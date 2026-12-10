/** POST /api/skills/<id>/archive (admin) -> set the skill's status to "archived". */
export default defineEventHandler(async (event) => {
  const ctx = await requireSkillAdmin(event)
  return setSkillStatus(ctx, idParam(event), 'archived')
})
