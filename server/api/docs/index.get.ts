/** GET /api/docs: the docs site's sidebar, home page and search index (published docs only). */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'public, max-age=30')
  return docsIndex(await loadDocs(event))
})
