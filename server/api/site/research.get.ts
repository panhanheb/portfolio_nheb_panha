/** GET /api/site/research -> research and publications shown on the website (featured ones), in their set order. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-cache')
  const db = getDB(event)
  if (!db) return []
  const rows = await allRows(db, 'SELECT * FROM research WHERE featured IS NOT 0 ORDER BY sort_order ASC, created_at ASC').catch(e => failWithDb(e))
  return rows.map(r => adminRowOut(ADMIN_TABLES.research!, r))
})
