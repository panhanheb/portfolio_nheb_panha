import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'

/**
 * PUT /api/registry/curation/<slug> (admin) -> feature or hide any published skill, wherever it
 * comes from. Body: { featured: true | false | null, hidden: boolean }. featured null = use
 * the skill's own value; both "unset" removes the row.
 */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  if (!SKILL_SLUG_PATTERN.test(slug) || slug.length > 64) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Unknown skill.' })
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const featured = body.featured === true ? true : body.featured === false ? false : null
  const hidden = body.hidden === true

  const res = featured === null && !hidden
    ? await client.from('skill_curation').delete().eq('slug', slug)
    : await client.from('skill_curation').upsert({ slug, featured, hidden }, { onConflict: 'slug' })
  if (res.error) {
    if (isMissingTable(res.error)) {
      throw createError({ statusCode: 503, statusMessage: 'Registry not set up', message: 'Run section 11 of supabase_schema.sql in the Supabase SQL editor first.' })
    }
    failWith(res.error)
  }
  invalidateRegistry()
  return { slug, featured, hidden }
})
