import type { GitHubPublishResult } from '#shared/skills'
import { addChangelogEntry } from '#shared/registry'
import { buildSkillFile, checkSkillFile, parseSkillFile, validateSkill } from '#shared/skillFormat'
import { checkSkillFiles, readSkillFiles } from '#shared/skillFiles'

/**
 * POST /api/skills/<id>/github (admin) -> publish a skill written in /admin to the GitHub
 * repository, in one commit: skills/<slug>/SKILL.md, its extra files (references/...), and this
 * version in CHANGELOG.md (with the version's change notes). From then on the CLI can install
 * it, and the site serves the GitHub copy. Needs NUXT_GITHUB_TOKEN with "Contents: read and write".
 *
 * Body { dryRun: true } -> only the plan: which files would be added, changed or deleted.
 * Text files in the folder that the skill no longer has are deleted; images and PDFs are kept.
 * Unchanged files aren't rewritten, and nothing is committed when nothing changed.
 */
export default defineEventHandler(async (event): Promise<GitHubPublishResult> => {
  const { db } = await requireSkillAdmin(event)
  const id = idParam(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as { dryRun?: unknown }
  const dryRun = body.dryRun === true
  const settings = githubSettings(event)
  if (!settings) throw createError({ statusCode: 503, statusMessage: 'GitHub not configured', message: 'The GitHub source is switched off (NUXT_PUBLIC_SKILLS_REPO).' })
  if (!settings.token) {
    throw createError({ statusCode: 503, statusMessage: 'GitHub not configured', message: 'Publishing to GitHub needs NUXT_GITHUB_TOKEN (a fine-grained token with "Contents: read and write" on the skills repository).' })
  }

  const row = await firstRow<any>(
    db,
    'SELECT s.*, c.name AS category_name FROM skills s LEFT JOIN skill_categories c ON c.id = s.category_id WHERE s.id = ?',
    id,
  ).catch(e => failWith(e))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })
  if (row.status === 'archived') throw createError({ statusCode: 409, statusMessage: 'Archived', message: 'Restore the skill before publishing it to GitHub.' })

  const category: string = row.category_name ?? ''
  const files = readSkillFiles(parseJson(row.files, []))
  const tags = jsonArray(row.tags).map(String)
  const check = validateSkill({ title: row.title, slug: row.slug, description: row.description, version: row.version, category, tags, content: row.content })
  const blockers = [
    ...check.errors,
    ...check.publishErrors,
    ...checkSkillFiles(files).map(i => ({ field: 'files' as const, message: i.message })),
  ]
  if (blockers.length) {
    throw createError({ statusCode: 422, statusMessage: 'Invalid skill', message: blockers[0]!.message, data: { code: 'invalid', issues: blockers } })
  }

  const version = await firstRow<{ change_notes: string }>(db, 'SELECT change_notes FROM skill_versions WHERE skill_id = ? AND version = ?', id, row.version).catch(() => null)
  const today = new Date().toISOString().slice(0, 10)
  const folder = `skills/${row.slug}/`

  try {
    const { head, files: repoFiles } = await listRepoFiles(settings, folder)
    const has = (path: string) => repoFiles.some(f => f.path === folder + path)

    // Fields the dashboard has no inputs for (license, compatibility) stay as the repository has them.
    const current = has('SKILL.md') ? parseSkillFile((await readRepoFile(settings, `${folder}SKILL.md`, head)) ?? '').meta : {}
    const file = buildSkillFile({
      slug: row.slug,
      title: row.title,
      description: row.description,
      version: row.version,
      author: row.author || undefined,
      category: category || undefined,
      tags,
      featured: !!toBool(row.featured),
      license: current.license,
      compatibility: current.compatibility,
      body: row.content,
    })
    const fileCheck = checkSkillFile(file, row.slug)
    if (fileCheck.errors.length) throw createError({ statusCode: 422, statusMessage: 'Invalid skill', message: fileCheck.errors[0]! })

    const existingChangelog = has('CHANGELOG.md') ? await readRepoFile(settings, `${folder}CHANGELOG.md`, head) : null
    const changelog = addChangelogEntry(existingChangelog, row.version, today, (version as any)?.change_notes ?? '')

    const { plan, writes, deletes } = await planSkillPublish(
      [{ path: 'SKILL.md', content: file }, { path: 'CHANGELOG.md', content: changelog }, ...files],
      repoFiles.map(f => ({ path: f.path.slice(folder.length), sha: f.sha })),
    )
    if (dryRun || (!writes.length && !deletes.length)) return { plan, commit: null, url: null }

    const result = await commitFiles(settings, `feat(skills): publish ${row.slug} v${row.version}`, [
      ...writes.map(w => ({ path: folder + w.path, content: w.content })),
      ...deletes.map(path => ({ path: folder + path, content: null })),
    ], head)
    await loadRepoSnapshot(event, { force: true, wait: true })
    invalidateRegistry()
    return { plan, commit: result.sha, url: result.url }
  } catch (e) {
    throw githubHttpError(e)
  }
})
