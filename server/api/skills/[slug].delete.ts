/** DELETE /api/skills/<id> (admin) -> delete a skill with its versions and download counts. */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const id = idParam(event)
  const { data, error } = await client.from('skills').delete().eq('id', id).select('id')
  if (error) failWith(error)
  if (!data?.length) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })
  invalidateRegistry()
  return { deleted: id }
})
