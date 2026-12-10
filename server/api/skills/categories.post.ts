/** POST /api/skills/categories (admin) -> create a category. */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const row = await readCategoryInput(event)
  const { data, error } = await client.from('skill_categories').insert(row).select('*').single()
  if (error) failWith(error, 'A category with this name already exists.')
  invalidateRegistry()
  setResponseStatus(event, 201)
  return toAdminCategory(data)
})
