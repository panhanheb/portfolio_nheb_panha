import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'

/**
 * PUT /api/registry/curation/<slug> (admin) -> feature or hide any published skill, wherever it
 * comes from. Body: { featured: true | false | null, hidden: boolean }. featured null = use
 * the skill's own value; both "unset" removes the row.
 */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  if (!SKILL_SLUG_PATTERN.test(slug) || slug.length > 64) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Unknown skill.' })
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const featured = body.featured === true ? true : body.featured === false ? false : null
  const hidden = body.hidden === true

  try {
    if (featured === null && !hidden) await runSql(db, 'DELETE FROM skill_curation WHERE slug = ?', slug)
    else {
      await runSql(
        db,
        `INSERT INTO skill_curation (slug, featured, hidden, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (slug) DO UPDATE SET featured = excluded.featured, hidden = excluded.hidden, updated_at = excluded.updated_at`,
        slug, featured, hidden, nowIso(),
      )
    }
  } catch (e) {
    failWith(e)
  }
  invalidateRegistry()
  return { slug, featured, hidden }
})
