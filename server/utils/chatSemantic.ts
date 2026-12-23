import { chatEmbeddingText, type ChatKnowledge } from './chatKnowledge'
import type { WorkersAiBinding } from './workersAi'

/*
 * Meaning-based matching for the portfolio chatbot, on Cloudflare Workers AI (the AI binding).
 *
 * bge-m3 turns text into vectors that are close when the meaning is close, in any of its
 * languages (Khmer included). Each chunk of the portfolio is turned into a vector once per Worker
 * instance and kept in memory (a changed chunk is a new text, so edits are picked up by
 * themselves); each question is one more call. retrieveChatContext then adds the chunks closest
 * to the question to the ones its words match.
 *
 * Cost: $0.012 (1,075 neurons) per million input tokens, so a few hundred chunks cost about
 * 0.05 neurons each and a question far less; the daily free 10,000 neurons go to the replies.
 * Without the binding (`nuxt dev`), after an error, or when it takes longer than WAIT_MS, the
 * reply uses word matching alone.
 */

export const EMBEDDING_MODEL = '@cf/baai/bge-m3'
/** Texts per call: well inside the model's 60,000-token window (chunks are at most 1,200 characters). */
const BATCH = 32
/** Vectors kept per instance (1,024 numbers each, about 4 KB). */
const CACHE_MAX = 800
/** Longest the reply waits for vectors; the chunks keep being embedded in the background. */
const WAIT_MS = 1_500
/** After a failure (daily allocation used up, model unavailable), word matching only for a while. */
const RETRY_AFTER_MS = 60_000

const vectors = new Map<string, Float32Array>()
const inflight = new Map<string, Promise<void>>()
let pausedUntil = 0

/** For tests: forget every vector. */
export const resetChatSemantic = () => {
  vectors.clear()
  inflight.clear()
  pausedUntil = 0
}

/** The vectors in the model's reply ({ data: number[][] }, or the same under `response`). */
const rowsOf = (out: unknown, n: number): number[][] | null => {
  const o = out as any
  const rows = [o?.data, o?.response, o?.response?.data, o?.result?.data].find(Array.isArray)
  if (!rows || rows.length !== n) return null
  const dim = Array.isArray(rows[0]) ? rows[0].length : 0
  return dim && rows.every((r: unknown) => Array.isArray(r) && r.length === dim && typeof r[0] === 'number') ? rows : null
}

/** A vector of length 1, so the dot product of two is their cosine similarity. */
const unit = (v: number[]): Float32Array => {
  const norm = Math.hypot(...v) || 1
  return Float32Array.from(v, x => x / norm)
}

const dot = (a: Float32Array, b: Float32Array) => {
  if (a.length !== b.length) return 0
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!
  return sum
}

/** Least recently used first: questions come and go, the portfolio's chunks stay. */
const remember = (text: string, vector: Float32Array) => {
  if (vectors.size >= CACHE_MAX) vectors.delete(vectors.keys().next().value!)
  vectors.set(text, vector)
}
const recall = (text: string) => {
  const v = vectors.get(text)
  if (v) { vectors.delete(text); vectors.set(text, v) }
  return v
}

/** Embeds the texts that have no vector yet (each text once, even across concurrent requests). */
const ensure = (ai: WorkersAiBinding, texts: string[]): Promise<void> => {
  const missing = [...new Set(texts)].filter(t => !vectors.has(t) && !inflight.has(t))
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH)
    const job = Promise.resolve()
      .then(() => ai.run(EMBEDDING_MODEL, { text: batch }))
      .then((out) => {
        const rows = rowsOf(out, batch.length)
        if (!rows) throw new Error('unexpected output')
        batch.forEach((t, j) => remember(t, unit(rows[j]!)))
      })
      .catch((err: any) => {
        pausedUntil = Date.now() + RETRY_AFTER_MS
        console.warn(`Workers AI ${EMBEDDING_MODEL}: ${err?.message || err}`)
      })
      .finally(() => batch.forEach(t => inflight.delete(t)))
    batch.forEach(t => inflight.set(t, job))
  }
  return Promise.all(texts.map(t => inflight.get(t)).filter(Boolean)).then(() => {})
}

/**
 * How close in meaning each chunk is to `query` (chunk id -> cosine similarity), or undefined
 * when that can't be known in time. `keepAlive` (event.waitUntil) lets the chunks finish
 * embedding after the reply has been sent.
 */
export const semanticChunkScores = async (
  ai: WorkersAiBinding,
  k: ChatKnowledge,
  query: string,
  keepAlive?: (job: Promise<unknown>) => void,
): Promise<Map<string, number> | undefined> => {
  if (!query.trim() || !k.chunks.length || Date.now() < pausedUntil) return undefined
  const texts = k.chunks.map(chatEmbeddingText)
  const questionText = query.trim().slice(0, 1200)
  const job = Promise.all([ensure(ai, [questionText]), ensure(ai, texts)])
  try { keepAlive?.(job) } catch { /* not supported here */ }

  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<'late'>(resolve => { timer = setTimeout(() => resolve('late'), WAIT_MS) })
  try {
    if (await Promise.race([job, late]) === 'late') return undefined
  } finally {
    clearTimeout(timer)
  }
  const question = recall(questionText)
  if (!question) return undefined
  const scores = new Map<string, number>()
  k.chunks.forEach((chunk, i) => {
    const v = recall(texts[i]!)
    if (v) scores.set(chunk.id, dot(question, v))
  })
  // Rank by meaning only when (nearly) every chunk could be compared.
  return scores.size >= k.chunks.length * 0.9 ? scores : undefined
}
