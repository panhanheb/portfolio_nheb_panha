/** GET /api/skills/<id>/versions (admin) -> the skill's saved versions, newest first. */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  const id = idParam(event)
  const rows = await allRows(db, 'SELECT * FROM skill_versions WHERE skill_id = ? ORDER BY created_at DESC', id).catch(e => failWith(e))
  setHeader(event, 'cache-control', 'no-store')
  return rows.map(toAdminVersion)
})
