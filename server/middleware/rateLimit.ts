import type { RateRule } from '../utils/rateLimit'

/*
 * Rate limits for the API, by path (see server/utils/rateLimit.ts). Pages and static files
 * aren't limited here. Sign-in, writes and anything that reaches GitHub get tighter rules.
 * The first matching rule applies, so the specific ones come first.
 */
const RULES: { test: (path: string, method: string) => boolean; rule: RateRule }[] = [
  { test: p => p === '/api/auth/login' || p === '/api/auth/password', rule: { name: 'auth-password', limit: 10, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/auth/'), rule: { name: 'auth', limit: 60, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/telemetry/'), rule: { name: 'telemetry', limit: 30, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/github/webhook'), rule: { name: 'webhook', limit: 60, windowMs: 60_000 } },
  // The chat widget checks for replies every few seconds while it is open.
  { test: p => p.startsWith('/api/chat/replies'), rule: { name: 'chat-replies', limit: 60, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/chat') || p.startsWith('/api/contact'), rule: { name: 'forms', limit: 20, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/admin/upload'), rule: { name: 'upload', limit: 30, windowMs: 60_000 } },
  { test: (p, m) => p.startsWith('/api/me/') && m !== 'GET', rule: { name: 'me-write', limit: 60, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/registry/') || /\/(github|curation|import-github)\b/.test(p), rule: { name: 'registry-admin', limit: 30, windowMs: 60_000 } },
  { test: (p, m) => p.startsWith('/api/skills') && m !== 'GET', rule: { name: 'skills-write', limit: 60, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/docs/search'), rule: { name: 'docs-search', limit: 60, windowMs: 60_000 } },
  { test: p => p.startsWith('/api/'), rule: { name: 'api', limit: 300, windowMs: 60_000 } },
]

export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0] ?? ''
  if (!path.startsWith('/api/')) return
  const method = event.method.toUpperCase()
  if (method === 'OPTIONS') return
  const match = RULES.find(r => r.test(path, method))
  if (match) await enforceRateLimit(event, match.rule)
})
