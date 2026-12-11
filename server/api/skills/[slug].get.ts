import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'

/**
 * GET /api/skills/<slug>     -> a published skill: rendered body, table of contents, files,
 *                               changelog, related skills and install stats
 * GET /api/skills/<slug>.md  -> its SKILL.md file (Copy, and anyone fetching the raw file)
 * Unlisted skills are served too: they are reachable by link, just not listed.
 */
export default defineEventHandler(async (event) => {
  const param = getRouterParam(event, 'slug') ?? ''
  const wantsFile = param.endsWith('.md')
  const slug = wantsFile ? param.slice(0, -3) : param
  if (!SKILL_SLUG_PATTERN.test(slug) || slug.length > 64) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })

  const registry = await loadRegistry(event)
  const skill = registry.skills.find(s => s.summary.slug === slug)
  if (!skill) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })

  setHeader(event, 'cache-control', 'public, max-age=60')
  if (wantsFile) {
    setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
    return skill.file
  }
  return skillDetail(skill, registry)
})
