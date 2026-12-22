/** PUT /api/skills/categories/<id> (admin) -> rename a category or change its description or order. */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const id = idParam(event, 'id')
  const row = await readCategoryInput(event)
  const { data, error } = await client.from('skill_categories').update(row).eq('id', id).select('*').maybeSingle()
  if (error) failWith(error, 'A category with this name already exists.')
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That category no longer exists.' })
  invalidateRegistry()
  return toAdminCategory(data)
})
