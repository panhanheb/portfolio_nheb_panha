/** GET /api/docs/search?q=: pages matching every word, best first (at most 20). */
export default defineEventHandler(async (event) => {
  const q = getQuery(event).q
  const text = (typeof q === 'string' ? q : '').trim().slice(0, 100)
  if (!text) return { results: [] }
  setHeader(event, 'cache-control', 'public, max-age=30')
  return { results: searchDocs(await loadDocs(event), text) }
})
