/** DELETE /api/skills/categories/<id> (admin) -> delete a category; its skills keep going, uncategorized. */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  const id = idParam(event, 'id')
  const deleted = await runSql(db, 'DELETE FROM skill_categories WHERE id = ?', id).catch(e => failWith(e))
  if (!deleted) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That category no longer exists.' })
  invalidateRegistry()
  return { deleted: id }
})
