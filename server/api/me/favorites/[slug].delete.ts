/** DELETE /api/me/favorites/:slug (signed in) -> remove one favorite (no error when it wasn't one). */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const slug = getRouterParam(event, 'slug')
  if (!isSkillSlug(slug)) throw badList('That skill name is not valid.')
  await runSql(useDB(event), 'DELETE FROM skill_favorites WHERE user_id = ? AND slug = ?', user.id, slug)
  return { ok: true }
})
