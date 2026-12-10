/**
 * GET /api/skills/<slug>     -> a published skill with its rendered body and table of contents
 * GET /api/skills/<slug>.md  -> its SKILL.md file (Copy, and anyone fetching the raw file)
 * Unlisted skills are served too: they are reachable by link, just not listed.
 */
export default defineEventHandler(async (event) => {
  const param = getRouterParam(event, 'slug') ?? ''
  const wantsFile = param.endsWith('.md')
  const slug = wantsFile ? param.slice(0, -3) : param

  const skill = await findSkill(event, slug)
  if (!skill) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })

  setHeader(event, 'cache-control', 'public, max-age=60')
  if (wantsFile) {
    setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
    return skill.file
  }
  return skillDetail(skill)
})
