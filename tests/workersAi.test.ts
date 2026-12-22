import { describe, expect, it, vi } from 'vitest'
import { WORKERS_AI_MODELS, askWorkersAi, workersAiBinding, workersAiInputs, workersAiText, type AiChatMessage, type WorkersAiBinding } from '../server/utils/workersAi'

const messages: AiChatMessage[] = [
  { role: 'system', content: 'You answer about the portfolio.' },
  { role: 'user', content: 'What does Panha build?' },
]

const fakeAi = (reply: (model: string) => unknown) => {
  const run = vi.fn(async (model: string, _inputs: Record<string, unknown>) => {
    const out = reply(model)
    if (out instanceof Error) throw out
    return out
  })
  return { ai: { run } satisfies WorkersAiBinding, run }
}

describe('workersAiText', () => {
  it('reads every reply shape the models return', () => {
    expect(workersAiText({ choices: [{ message: { role: 'assistant', content: ' Flutter apps. ' } }] })).toBe('Flutter apps.')
    expect(workersAiText({ choices: [{ text: 'Web apps.' }] })).toBe('Web apps.')
    expect(workersAiText({ response: 'APIs.' })).toBe('APIs.')
    expect(workersAiText('  Plain text. ')).toBe('Plain text.')
  })
  it('returns empty text for anything else', () => {
    for (const out of [null, undefined, {}, { choices: [] }, { choices: [{ message: { content: null } }] }, { response: 42 }]) {
      expect(workersAiText(out)).toBe('')
    }
  })
})

describe('workersAiInputs', () => {
  it('sends the chat and limits the reply length', () => {
    expect(workersAiInputs(WORKERS_AI_MODELS[0]!, messages)).toEqual({ messages, max_tokens: 300, temperature: 0.5 })
  })
  it('turns off Gemma 4 thinking so the answer fits in max_tokens', () => {
    expect(workersAiInputs('@cf/google/gemma-4-26b-a4b-it', messages)).toMatchObject({ chat_template_kwargs: { enable_thinking: false } })
  })
})

describe('askWorkersAi', () => {
  it('answers with the first model that replies', async () => {
    const { ai, run } = fakeAi(() => ({ choices: [{ message: { content: 'Mobile and web apps.' } }] }))
    await expect(askWorkersAi(ai, messages)).resolves.toEqual({ text: 'Mobile and web apps.', model: WORKERS_AI_MODELS[0], error: '' })
    expect(run).toHaveBeenCalledTimes(1)
  })
  it('falls back to the next model when one fails or replies empty', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ai, run } = fakeAi(model => (model === 'a' ? new Error('model unavailable') : model === 'b' ? { response: '' } : { response: 'From c.' }))
    await expect(askWorkersAi(ai, messages, ['a', 'b', 'c'])).resolves.toEqual({ text: 'From c.', model: 'c', error: '' })
    expect(run.mock.calls.map(c => c[0])).toEqual(['a', 'b', 'c'])
  })
  it('reports the last error when every model fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ai } = fakeAi(() => new Error('daily free allocation used up'))
    await expect(askWorkersAi(ai, messages, ['a', 'b'])).resolves.toEqual({ text: '', model: '', error: 'Workers AI b: daily free allocation used up' })
  })
  it('gives up on a model that takes too long', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ai: WorkersAiBinding = { run: model => (model === 'slow' ? new Promise(() => {}) : Promise.resolve({ response: 'Fast.' })) }
    await expect(askWorkersAi(ai, messages, ['slow', 'fast'], 20)).resolves.toMatchObject({ text: 'Fast.', model: 'fast' })
  })
})

describe('workersAiBinding', () => {
  it('finds the AI binding only on Cloudflare', () => {
    const ai = { run: async () => ({}) }
    expect(workersAiBinding({ context: { cloudflare: { env: { AI: ai } } } } as any)).toBe(ai)
    expect(workersAiBinding({ context: {} } as any)).toBeUndefined()
    expect(workersAiBinding({ context: { cloudflare: { env: { AI: {} } } } } as any)).toBeUndefined()
  })
})
