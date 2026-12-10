/**
 * GET /api/skills/<slug>     -> the skill with its rendered body and table of contents
 * GET /api/skills/<slug>.md  -> the original SKILL.md file (for Download, Copy and curl installs)
 */
export default defineEventHandler(async (event) => {
  const param = getRouterParam(event, 'slug') ?? ''
  const wantsFile = param.endsWith('.md')
  const slug = wantsFile ? param.slice(0, -3) : param

  const skill = await findAgentSkill(slug)
  if (!skill) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })

  setHeader(event, 'cache-control', 'public, max-age=300')
  if (wantsFile) {
    setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
    return skill.markdown
  }
  return skill.detail
})
