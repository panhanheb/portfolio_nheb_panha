/** GET /api/site/posts -> every blog post (the site falls back to its built-in posts when empty). */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-cache')
  const db = getDB(event)
  if (!db) return []
  const rows = await allRows(db, 'SELECT * FROM blog_posts ORDER BY published_at DESC, created_at DESC').catch(e => failWithDb(e))
  return rows.map(r => adminRowOut(ADMIN_TABLES.blog_posts!, r))
})
