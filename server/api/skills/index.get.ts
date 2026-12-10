
/**
 * GET /api/skills -> listed, published skills (no body), featured first.
 *   ?q=nuxt dark mode   every word must match (title, tags, category, description, body)
 *   ?category=web-design  category slug
 *   ?tag=design-system    tag slug
 */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 200) : '')
  const registry = await loadRegistry(event)
  const results = searchSkills(registry.skills.filter(s => s.listed), {
    q: str(query.q),
    category: str(query.category),
    tag: str(query.tag),
  })
  setHeader(event, 'cache-control', 'public, max-age=60')
  return results.map(s => s.summary)
})
