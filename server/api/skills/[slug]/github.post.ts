import type { GitHubCommitResult } from '#shared/skills'
import { addChangelogEntry } from '#shared/registry'
import { buildSkillFile, checkSkillFile, validateSkill } from '#shared/skillFormat'

/**
 * POST /api/skills/<id>/github (admin) -> publish a skill written in /admin to the GitHub
 * repository: commits skills/<slug>/SKILL.md and adds this version to its CHANGELOG.md (with
 * the version's change notes), in one commit. From then on the CLI can install it, and the
 * site serves the GitHub copy. Needs NUXT_GITHUB_TOKEN with "Contents: read and write".
 */
export default defineEventHandler(async (event): Promise<GitHubCommitResult> => {
  const { client } = await requireSkillAdmin(event)
  const id = idParam(event)
  const settings = githubSettings(event)
  if (!settings) throw createError({ statusCode: 503, statusMessage: 'GitHub not configured', message: 'The GitHub source is switched off (NUXT_PUBLIC_SKILLS_REPO).' })

  const { data: row, error } = await client.from('skills').select('*, category:skill_categories(name)').eq('id', id).maybeSingle()
  if (error) failWith(error)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })
  if (row.status === 'archived') throw createError({ statusCode: 409, statusMessage: 'Archived', message: 'Restore the skill before publishing it to GitHub.' })

  const category = row.category?.name ?? ''
  const check = validateSkill({ title: row.title, slug: row.slug, description: row.description, version: row.version, category, tags: row.tags ?? [], content: row.content })
  const blockers = [...check.errors, ...check.publishErrors]
  if (blockers.length) {
    throw createError({ statusCode: 422, statusMessage: 'Invalid skill', message: blockers[0]!.message, data: { code: 'invalid', issues: blockers } })
  }

  const file = buildSkillFile({
    slug: row.slug,
    title: row.title,
    description: row.description,
    version: row.version,
    author: row.author || undefined,
    category: category || undefined,
    tags: row.tags ?? [],
    featured: !!row.featured,
    body: row.content,
  })
  const fileCheck = checkSkillFile(file, row.slug)
  if (fileCheck.errors.length) throw createError({ statusCode: 422, statusMessage: 'Invalid skill', message: fileCheck.errors[0]! })

  const { data: version } = await client.from('skill_versions').select('change_notes').eq('skill_id', id).eq('version', row.version).maybeSingle()
  const today = new Date().toISOString().slice(0, 10)

  try {
    const changelogPath = `skills/${row.slug}/CHANGELOG.md`
    const existing = await readRepoFile(settings, changelogPath)
    const changelog = addChangelogEntry(existing, row.version, today, (version as any)?.change_notes ?? '')
    const result = await commitFiles(settings, `feat(skills): publish ${row.slug} v${row.version}`, [
      { path: `skills/${row.slug}/SKILL.md`, content: file },
      ...(changelog !== existing ? [{ path: changelogPath, content: changelog }] : []),
    ])
    await loadRepoSnapshot(event, { force: true, wait: true })
    invalidateRegistry()
    return { commit: result.sha, url: result.url }
  } catch (e) {
    throw githubHttpError(e)
  }
})
