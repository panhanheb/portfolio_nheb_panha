import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildChatKnowledge } from '../server/utils/chatKnowledge'
import { EMBEDDING_MODEL, resetChatSemantic, semanticChunkScores } from '../server/utils/chatSemantic'
import { sources } from './helpers/chatFixtures'

/*
 * Meaning-based matching with a fake Workers AI binding: a text's "meaning" is which of a few
 * themes it mentions, so a question about couriers lands nearest the driver app.
 */

const THEMES = [/driver|delivery|courier|ដឹកជញ្ជូន/i, /glass|widget/i, /nuxt/i]
const embedOf = (text: string) => [...THEMES.map(t => (t.test(text) ? 1 : 0)), 0.2]

const fakeAi = () => ({
  run: vi.fn(async (_model: string, inputs: { text: string[] }) => ({ shape: [inputs.text.length, 4], data: inputs.text.map(embedOf) })),
})

const k = buildChatKnowledge(sources(), 'en')
beforeEach(() => resetChatSemantic())
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('semanticChunkScores', () => {
  it('scores every chunk by closeness to the question', async () => {
    const ai = fakeAi()
    const scores = (await semanticChunkScores(ai, k, 'Which app is for couriers?'))!
    expect(scores.size).toBe(k.chunks.length)
    // Every chunk that mentions delivery ties for the top; the others are far below.
    expect(scores.get('project-3')).toBeCloseTo(Math.max(...scores.values()), 6)
    expect(scores.get('project-3')!).toBeGreaterThan(scores.get('post-2')! + 0.3)
    expect(ai.run.mock.calls.every(([model]) => model === EMBEDDING_MODEL)).toBe(true)
  })

  it('embeds the portfolio once, in batches, and then only each new question', async () => {
    const ai = fakeAi()
    await semanticChunkScores(ai, k, 'first question')
    const first = ai.run.mock.calls.length
    expect(ai.run.mock.calls.every(([, inputs]) => inputs.text.length <= 32)).toBe(true)
    await semanticChunkScores(ai, k, 'second question')
    expect(ai.run.mock.calls.length).toBe(first + 1)
    expect(ai.run.mock.calls[first]![1].text).toEqual(['second question'])
    await semanticChunkScores(ai, k, 'second question')
    expect(ai.run.mock.calls.length).toBe(first + 1)
  })

  it('gives up for a minute after an error, so replies use word matching', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ai = { run: vi.fn(async () => { throw new Error('daily free allocation used up') }) }
    expect(await semanticChunkScores(ai, k, 'Which app is for couriers?')).toBeUndefined()
    const calls = ai.run.mock.calls.length
    expect(await semanticChunkScores(ai, k, 'another question')).toBeUndefined()
    expect(ai.run.mock.calls.length).toBe(calls)
  })

  it('does not hold up the reply when the model is slow, and keeps embedding in the background', async () => {
    vi.useFakeTimers()
    const ai = { run: vi.fn(() => new Promise<never>(() => {})) }
    const keepAlive = vi.fn()
    const pending = semanticChunkScores(ai, k, 'Which app is for couriers?', keepAlive)
    await vi.advanceTimersByTimeAsync(1_600)
    expect(await pending).toBeUndefined()
    expect(keepAlive).toHaveBeenCalledOnce()
  })

  it('ignores output it does not understand, and empty questions', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ai = { run: vi.fn(async () => ({ response: 'not vectors' })) }
    expect(await semanticChunkScores(ai, k, 'Which app is for couriers?')).toBeUndefined()
    resetChatSemantic()
    const ok = fakeAi()
    expect(await semanticChunkScores(ok, k, '   ')).toBeUndefined()
    expect(ok.run).not.toHaveBeenCalled()
  })
})
