/**
 * GET /api/site/content -> the website's saved sections and the experience timeline, for
 * app/composables/useSiteContent.ts: { content: [{ key, value }], experiences: [...] }.
 * Empty lists until something is saved in /admin; the site then shows its built-in defaults.
 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-cache')
  const db = getDB(event)
  if (!db) return { content: [], experiences: [] }
  try {
    const [content = [], experiences = []] = (await db.batch([
      sql(db, 'SELECT key, value FROM site_content'),
      sql(db, 'SELECT * FROM experiences ORDER BY sort_order ASC, created_at ASC'),
    ])).map(r => (r.results ?? []) as Record<string, unknown>[])
    return {
      content: content.map(r => ({ key: String(r.key), value: parseJson(r.value, {}) })),
      experiences: experiences.map(r => adminRowOut(ADMIN_TABLES.experiences!, r)),
    }
  } catch (e) {
    return failWithDb(e)
  }
})
