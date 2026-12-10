/** POST /api/skills (admin) -> create a skill as a draft, or published when `publish: true`. */
export default defineEventHandler(async (event) => {
  const ctx = await requireSkillAdmin(event)
  const input = await readSkillInput(event)
  setResponseStatus(event, 201)
  return saveSkill(ctx, input)
})
