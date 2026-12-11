import type { GitHubImportResult } from '#shared/skills'
import { SKILL_SLUG_PATTERN, splitTitle } from '#shared/skillFormat'
import { SKILL_FILE_LIMITS, checkSkillFiles, reservedSkillFile, type SkillFile } from '#shared/skillFiles'
import { isTextSkillPath } from '#shared/skillPath'

/**
 * POST /api/skills/import-github (admin) { slug, replace? } -> copy a skill from the GitHub
 * repository into the dashboard, with its text files (references/...), so it can be edited in
 * /admin and published back with "Publish to GitHub".
 *
 * A new copy is saved as a draft: the site keeps serving the GitHub version until it is
 * published again. When the dashboard already has this slug, `replace: true` overwrites that
 * copy (its History keeps earlier versions); without it the answer is 409.
 *
 * Images and PDFs stay in the repository (publishing never deletes them). A text file the
 * dashboard can't hold (not UTF-8, or over the size limits) stops the import: a later publish
 * would otherwise delete it from the repository.
 */
export default defineEventHandler(async (event): Promise<GitHubImportResult> => {
  const ctx = await requireSkillAdmin(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as { slug?: unknown; replace?: unknown }
  const slug = typeof body.slug === 'string' ? body.slug : ''
  if (!SKILL_SLUG_PATTERN.test(slug) || slug.length > 64) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Unknown skill.' })
  if (!githubSettings(event)) throw createError({ statusCode: 503, statusMessage: 'GitHub not configured', message: 'The GitHub source is switched off (NUXT_PUBLIC_SKILLS_REPO).' })

  const snapshot = await loadRepoSnapshot(event, { wait: true })
  if (!snapshot) throw createError({ statusCode: 502, statusMessage: 'GitHub error', message: 'Could not read the GitHub repository. Click Refresh and try again.' })
  const gh = readGitHubSkills(snapshot)
  const skill = gh.skills.find(s => s.slug === slug)
  if (!skill) throw createError({ statusCode: 404, statusMessage: 'Not found', message: `skills/${slug} is not in ${gh.repo} (or has errors: see the GitHub registry panel).` })

  const { data: existing, error } = await ctx.client.from('skills').select('*').eq('slug', slug).maybeSingle()
  if (error) failWith(error)
  if (existing && body.replace !== true) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Conflict',
      message: `The dashboard already has a copy of ${slug}. Open it, or replace it with the GitHub version.`,
      data: { code: 'exists' },
    })
  }

  // The skill's text files, exactly as they are in the repository.
  const strict = new TextDecoder('utf-8', { fatal: true })
  const files: SkillFile[] = []
  const skipped: GitHubImportResult['skipped'] = []
  for (const f of skill.files) {
    if (reservedSkillFile(f.path)) continue
    if (!isTextSkillPath(f.path)) {
      skipped.push({ path: f.path, reason: 'Binary file: it stays in the repository, and publishing keeps it.' })
      continue
    }
    const bytes = snapshot.files.get(`skills/${slug}/${f.path}`)
    if (!bytes) continue
    let content: string
    try {
      content = strict.decode(bytes).replace(/^﻿/, '').replace(/\r\n?/g, '\n')
    } catch {
      throw createError({ statusCode: 422, statusMessage: 'Cannot import', message: `skills/${slug}/${f.path} is not UTF-8 text, so the dashboard can't hold it. Edit this skill in the repository instead.` })
    }
    files.push({ path: f.path, content })
  }
  const problems = checkSkillFiles(files)
  if (problems.length) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Cannot import',
      message: `${problems[0]!.message} The dashboard holds up to ${SKILL_FILE_LIMITS.maxFiles} files of ${Math.round(SKILL_FILE_LIMITS.maxFileBytes / 1024)} KB; edit this skill in the repository instead.`,
    })
  }

  // The "# Title" heading comes from the title field, as in the editor.
  const { title: h1, rest } = splitTitle(skill.body)
  const content = (h1 && h1.toLowerCase() === skill.title.toLowerCase() ? rest : skill.body).trim() + '\n'
  const commit = snapshot.commit ? ` (commit ${snapshot.commit.slice(0, 7)})` : ''

  const saved = await saveSkill(ctx, {
    title: skill.title,
    slug,
    description: skill.description,
    categoryId: skill.category ? await ensureCategory(ctx.client, skill.category) : existing?.category_id ?? null,
    content,
    files,
    version: skill.version,
    tags: skill.tags,
    coverImage: existing?.cover_image || null,
    isPublic: existing ? existing.is_public !== false : true,
    featured: skill.featured,
    author: skill.author || 'Nheb Panha',
    changeNotes: `Imported from GitHub${commit}.`,
  }, existing?.id)

  return { skill: saved, files: files.length, skipped }
})
