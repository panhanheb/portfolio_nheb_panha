/** GET /api/skills/categories -> categories that have listed skills, with counts and the tag list. */
export default defineEventHandler(async (event) => {
  const registry = await loadRegistry(event)
  setHeader(event, 'cache-control', 'public, max-age=60')
  return { categories: registry.categories, tags: listTags(registry.skills) }
})
