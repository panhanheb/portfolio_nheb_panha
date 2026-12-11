import type { GitHubCommitResult } from '#shared/skills'
import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'

/**
 * DELETE /api/registry/skills/<slug> (admin) -> remove the skill's folder from the GitHub
 * repository in one commit. CLI users who installed it keep their copy; `panha-skills update`
 * then reports it as no longer in the registry.
 */
export default defineEventHandler(async (event): Promise<GitHubCommitResult> => {
  await requireSkillAdmin(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  if (!SKILL_SLUG_PATTERN.test(slug) || slug.length > 64) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Unknown skill.' })
  const settings = githubSettings(event)
  if (!settings) throw createError({ statusCode: 503, statusMessage: 'GitHub not configured', message: 'The GitHub source is switched off (NUXT_PUBLIC_SKILLS_REPO).' })

  try {
    const { head, paths } = await listRepoFiles(settings, `skills/${slug}/`)
    if (!paths.length) throw createError({ statusCode: 404, statusMessage: 'Not found', message: `skills/${slug} is not in ${settings.repo}.` })
    const result = await commitFiles(settings, `chore(skills): remove ${slug}`, paths.map(path => ({ path, content: null })), head)
    await loadRepoSnapshot(event, { force: true, wait: true })
    invalidateRegistry()
    return { commit: result.sha, url: result.url }
  } catch (e) {
    throw githubHttpError(e)
  }
})
