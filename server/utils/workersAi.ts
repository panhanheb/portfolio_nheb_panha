import type { H3Event } from 'h3'

/*
 * Cloudflare Workers AI for the portfolio chatbot: AI answers with no API key.
 * It uses the AI binding in wrangler.jsonc, so it only runs on Cloudflare (not in `nuxt dev`).
 *
 * Cost (https://developers.cloudflare.com/workers-ai/platform/pricing/, December 2026):
 * 10,000 neurons a day are free, reset at 00:00 UTC. On the Workers Free plan, calls fail
 * once they are used up and the chat falls back to built-in answers until the reset.
 *   SEA-LION v4 27B: 31,876 neurons per million input tokens, 50,488 per million output.
 *   Gemma 4 26B:      9,091 neurons per million input tokens, 27,273 per million output.
 * A reply sends the rules, a short profile and only the portfolio parts that match the question
 * (server/utils/chatKnowledge.ts), so each reply costs fewer input tokens than the whole portfolio.
 * Choose the model with NUXT_WORKERS_AI_MODEL; the defaults below are tried after it.
 */

export interface AiChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

export interface WorkersAiBinding { run: (model: string, inputs: Record<string, unknown>) => Promise<unknown> }

/** SEA-LION is tuned for Southeast Asian languages (Khmer included); Gemma 4 is the backup. */
export const WORKERS_AI_MODELS = ['@cf/aisingapore/gemma-sea-lion-v4-27b-it', '@cf/google/gemma-4-26b-a4b-it']

/** The AI binding when running on Cloudflare, otherwise undefined. */
export const workersAiBinding = (event: H3Event): WorkersAiBinding | undefined => {
  const ai = (event.context as any).cloudflare?.env?.AI
  return typeof ai?.run === 'function' ? ai : undefined
}

/** Request body for one model. Gemma 4 thinks first by default, which would use up max_tokens. */
export const workersAiInputs = (model: string, messages: AiChatMessage[], maxTokens = 300) => ({
  messages,
  max_tokens: maxTokens,
  temperature: 0.5,
  ...(model.includes('gemma-4') ? { chat_template_kwargs: { enable_thinking: false } } : {}),
})

/** The reply text, whichever shape the model returns (chat completion, text completion or { response }). */
export const workersAiText = (out: unknown): string => {
  if (typeof out === 'string') return out.trim()
  const o = out as any
  const text = o?.choices?.[0]?.message?.content ?? o?.choices?.[0]?.text ?? o?.response
  return typeof text === 'string' ? text.trim() : ''
}

/** Tries each model in turn; returns the first non-empty reply, or the last error. */
export const askWorkersAi = async (
  ai: WorkersAiBinding,
  messages: AiChatMessage[],
  models: string[] = WORKERS_AI_MODELS,
  timeoutMs = 20_000,
  maxTokens = 300,
): Promise<{ text: string; model: string; error: string }> => {
  let error = 'Workers AI: no model to try'
  for (const model of models) {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const out = await Promise.race([
        ai.run(model, workersAiInputs(model, messages, maxTokens)),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`no reply within ${timeoutMs / 1000}s`)), timeoutMs)
        }),
      ])
      const text = workersAiText(out)
      if (text) return { text, model, error: '' }
      error = `Workers AI ${model}: empty reply`
    } catch (err: any) {
      error = `Workers AI ${model}: ${err?.message || err}`
    } finally {
      clearTimeout(timer)
    }
    console.warn(error)
  }
  return { text: '', model: '', error }
}
