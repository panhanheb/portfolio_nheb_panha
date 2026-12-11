import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'

/**
 * GET /api/skills/<slug>/download -> the SKILL.md file as a download (Download button, curl
 * install command). Each request counts as one install from the site.
 */
export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  if (!SKILL_SLUG_PATTERN.test(slug)) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })
  const skill = await findSkill(event, slug)
  if (!skill) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })

  await recordInstall(event, skill, 'web')
  setHeader(event, 'cache-control', 'no-store')
  setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
  setHeader(event, 'content-disposition', 'attachment; filename="SKILL.md"')
  return skill.file
})
