/** POST /api/me/favorites { slugs: string[] } (signed in) -> add favorites (existing ones are kept). */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const slugs = Array.isArray(body.slugs) ? [...new Set(body.slugs)] : null
  if (!slugs || !slugs.length) throw badList('Send the skills to add as { slugs: [...] }.')
  if (slugs.length > MY_FAVORITES_MAX) throw badList(`Send at most ${MY_FAVORITES_MAX} skills at a time.`)
  if (!slugs.every(isSkillSlug)) throw badList('A skill name is not valid.')

  const db = useDB(event)
  const known = new Set((await allRows<{ slug: string }>(db, 'SELECT slug FROM skill_favorites WHERE user_id = ?', user.id)).map(r => r.slug))
  const added = slugs.filter(s => !known.has(s))
  if (!added.length) return { ok: true }
  if (known.size + added.length > MY_FAVORITES_MAX) throw badList(`You can keep up to ${MY_FAVORITES_MAX} favorites. Remove some first.`)
  try {
    await db.batch(added.map(slug => sql(db, 'INSERT INTO skill_favorites (user_id, slug) VALUES (?, ?) ON CONFLICT (user_id, slug) DO NOTHING', user.id, slug)))
  } catch (e) {
    failWithDb(e)
  }
  return { ok: true }
})
