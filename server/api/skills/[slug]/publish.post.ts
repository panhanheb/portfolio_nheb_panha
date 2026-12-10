/** POST /api/skills/<id>/publish (admin) -> set the skill's status to "published". */
export default defineEventHandler(async (event) => {
  const ctx = await requireSkillAdmin(event)
  return setSkillStatus(ctx, idParam(event), 'published')
})
