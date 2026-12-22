/** DELETE /api/skills/categories/<id> (admin) -> delete a category; its skills keep going, uncategorized. */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const id = idParam(event, 'id')
  const { data, error } = await client.from('skill_categories').delete().eq('id', id).select('id')
  if (error) failWith(error)
  if (!data?.length) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That category no longer exists.' })
  invalidateRegistry()
  return { deleted: id }
})
