/** GET /api/me/favorites (signed in) -> [{ slug, created_at }], newest first. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return allRows<{ slug: string; created_at: string }>(
    useDB(event),
    'SELECT slug, created_at FROM skill_favorites WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    user.id,
    MY_FAVORITES_MAX,
  )
})
