import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'
import { unsafeSkillPath } from '#shared/skillPath'

/**
 * GET /api/skills/<slug>/files/<path> -> an extra file (references/...) of a published skill
 * written in /admin, as plain text. Skills from GitHub link to their files on GitHub instead.
 * Always text/plain with nosniff, so a stored .html or .svg can't run in the visitor's browser.
 */
export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const path = getRouterParam(event, 'path') ?? ''
  if (!SKILL_SLUG_PATTERN.test(slug) || slug.length > 64 || unsafeSkillPath(path)) {
    throw createError({ statusCode: 404, statusMessage: 'File not found' })
  }
  const skill = await findSkill(event, slug)
  const file = skill?.extraFiles.find(f => f.path === path)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'File not found' })

  setHeader(event, 'cache-control', 'public, max-age=60')
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'content-security-policy', "default-src 'none'; sandbox")
  setHeader(event, 'content-disposition', `inline; filename="${path.split('/').pop()}"`)
  return file.content
})
