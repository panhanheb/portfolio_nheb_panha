/** POST /api/skills/<id>/unpublish (admin) -> set the skill's status to "draft". */
export default defineEventHandler(async (event) => {
  const ctx = await requireSkillAdmin(event)
  return setSkillStatus(ctx, idParam(event), 'draft')
})
