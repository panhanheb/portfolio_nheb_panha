/** GET /api/site/projects -> every project, newest first (the site hides featured = false and falls back to its built-in list when empty). */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-cache')
  const db = getDB(event)
  if (!db) return []
  const rows = await allRows(db, 'SELECT * FROM projects ORDER BY created_at DESC').catch(e => failWithDb(e))
  return rows.map(r => adminRowOut(ADMIN_TABLES.projects!, r))
})
