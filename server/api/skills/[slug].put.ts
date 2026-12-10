/**
 * PUT /api/skills/<id> (admin) -> update a skill. A published skill stays published (and must
 * pass the publish checks); `publish: true` publishes a draft in the same step.
 * The route param is named "slug" to share the path with GET /api/skills/<slug>; here it is the id.
 */
export default defineEventHandler(async (event) => {
  const ctx = await requireSkillAdmin(event)
  const id = idParam(event)
  return saveSkill(ctx, await readSkillInput(event), id)
})
