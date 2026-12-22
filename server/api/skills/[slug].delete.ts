/** DELETE /api/skills/<id> (admin) -> delete a skill with its versions and download counts. */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  const id = idParam(event)
  const deleted = await runSql(db, 'DELETE FROM skills WHERE id = ?', id).catch(e => failWith(e))
  if (!deleted) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })
  invalidateRegistry()
  return { deleted: id }
})
