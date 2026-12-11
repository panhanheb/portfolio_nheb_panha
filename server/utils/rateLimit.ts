import type { H3Event } from 'h3'

/*
 * Request rate limiting for the API (server/middleware/rateLimit.ts applies it by path).
 *
 * Two layers:
 *   - In memory, per server instance: a sliding window per client IP and rule. Always on.
 *     On Cloudflare each Worker isolate has its own memory, so this is a best-effort guard
 *     against bursts from one client, not a global quota.
 *   - Optional Cloudflare Rate Limiting binding named RATE_LIMITER (wrangler.jsonc
 *     "ratelimits"): when present it is checked as well, and is global across isolates.
 * For hard global limits also add a Cloudflare WAF rate-limiting rule on /api/*.
 */

export interface RateRule {
  /** Name of the bucket, e.g. "telemetry". */
  name: string
  /** Requests allowed per window per IP. */
  limit: number
  windowMs: number
}

const MAX_KEYS = 10_000
const hits = new Map<string, number[]>()

/** The client's IP: Cloudflare's header first, then the socket / X-Forwarded-For. */
export const clientIp = (event: H3Event) =>
  getRequestHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown'

const checkMemory = (key: string, rule: RateRule): { ok: boolean; retryAfter: number; remaining: number } => {
  const now = Date.now()
  const since = now - rule.windowMs
  const list = (hits.get(key) ?? []).filter(t => t > since)
  if (list.length >= rule.limit) {
    hits.set(key, list)
    return { ok: false, retryAfter: Math.max(1, Math.ceil((list[0]! + rule.windowMs - now) / 1000)), remaining: 0 }
  }
  list.push(now)
  hits.set(key, list)
  if (hits.size > MAX_KEYS) {
    // Forget the oldest keys so memory stays bounded.
    for (const k of [...hits.keys()].slice(0, hits.size - MAX_KEYS)) hits.delete(k)
  }
  return { ok: true, retryAfter: 0, remaining: rule.limit - list.length }
}

/** Throw a 429 when the client went over `rule`. Sets the usual RateLimit headers. */
export const enforceRateLimit = async (event: H3Event, rule: RateRule) => {
  const ip = clientIp(event)
  const key = `${rule.name}:${ip}`
  const memory = checkMemory(key, rule)
  setHeader(event, 'ratelimit-limit', String(rule.limit))
  setHeader(event, 'ratelimit-remaining', String(memory.remaining))

  let ok = memory.ok
  const binding = (event.context as any).cloudflare?.env?.RATE_LIMITER as { limit?: (o: { key: string }) => Promise<{ success: boolean }> } | undefined
  if (ok && typeof binding?.limit === 'function') {
    try { ok = (await binding.limit({ key })).success } catch { /* binding unavailable: memory decides */ }
  }
  if (!ok) {
    setHeader(event, 'retry-after', memory.retryAfter || Math.ceil(rule.windowMs / 1000))
    throw createError({ statusCode: 429, statusMessage: 'Too Many Requests', message: 'Too many requests. Slow down and try again shortly.' })
  }
}
