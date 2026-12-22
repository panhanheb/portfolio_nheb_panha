import { validateSkill } from '#shared/skillFormat'

/**
 * POST /api/skills/import (admin) -> copy the repo's agent/*.md skills into the registry.
 * Body: { slugs?: string[] } (default: every file not imported yet). Skills that pass the
 * publish checks are published, others are saved as drafts. Existing slugs are left alone.
 */
export default defineEventHandler(async (event) => {
  const ctx = await requireSkillAdmin(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as { slugs?: unknown }
  const wanted = Array.isArray(body.slugs) ? new Set(body.slugs.map(String)) : null

  const { data: existing, error } = await ctx.client.from('skills').select('slug')
  if (error) failWith(error)
  const taken = new Set((existing ?? []).map((s: any) => s.slug as string))

  const imported: { slug: string; status: 'published' | 'draft' }[] = []
  const skipped: { slug: string; reason: string }[] = []
  for (const b of await readBundledSkills()) {
    if (wanted && !wanted.has(b.slug)) continue
    if (taken.has(b.slug)) { skipped.push({ slug: b.slug, reason: 'Already in the registry.' }); continue }

    const check = validateSkill({ ...b, content: b.body })
    if (check.errors.length) { skipped.push({ slug: b.slug, reason: check.errors[0]!.message }); continue }
    const publish = !check.publishErrors.length
    await saveSkill(ctx, {
      title: b.title,
      slug: b.slug,
      description: b.description,
      categoryId: b.category ? await ensureCategory(ctx.client, b.category) : null,
      content: b.body,
      files: [],
      version: b.version,
      tags: b.tags,
      coverImage: null,
      isPublic: true,
      featured: b.featured,
      author: b.author,
      changeNotes: 'Imported from the agent/ folder.',
      publish,
    })
    imported.push({ slug: b.slug, status: publish ? 'published' : 'draft' })
  }
  return { imported, skipped }
})
