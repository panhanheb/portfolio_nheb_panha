/** GET /api/docs/:topic/:page: one docs page, rendered, with its neighbours and related topics. */
export default defineEventHandler(async (event) => {
  const topic = docSlugParam(event, 'topic')
  const page = docSlugParam(event, 'page')
  const detail = docPageDetail(await loadDocs(event), topic, page)
  if (!detail) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'No such page.' })
  setHeader(event, 'cache-control', 'public, max-age=30')
  return detail
})
