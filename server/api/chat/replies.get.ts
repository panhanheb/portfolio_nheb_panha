/**
 * GET /api/chat/replies?session=<id>&since=<ISO time> -> the admin's replies to this visitor's
 * chat (/admin -> Chatbot inbox), oldest first. Each chat has a random, unguessable session id
 * kept in the visitor's browser, so nobody can read another visitor's replies.
 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  const query = getQuery(event)
  const session = typeof query.session === 'string' ? query.session : ''
  if (!/^[A-Za-z0-9-]{20,64}$/.test(session)) return []
  const since = typeof query.since === 'string' && !Number.isNaN(Date.parse(query.since)) ? new Date(query.since).toISOString() : '1970-01-01T00:00:00.000Z'
  const db = getDB(event)
  if (!db) return []
  return allRows(db, 'SELECT id, message, created_at FROM chat_replies WHERE session_id = ? AND created_at > ? ORDER BY created_at LIMIT 50', session, since)
    .catch(() => [])
})
