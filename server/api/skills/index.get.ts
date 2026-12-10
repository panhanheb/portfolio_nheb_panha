/** GET /api/skills -> every agent skill (no body), featured first. */
export default defineEventHandler(async (event) => {
  const skills = await loadAgentSkills()
  setHeader(event, 'cache-control', 'public, max-age=300')
  return skills.map((s) => s.summary)
})
