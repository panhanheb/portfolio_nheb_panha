/** GET /api/me/installed (signed in) -> [{ slug, agent, scope, version, installed_at }]. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return allRows<InstalledRow>(
    useDB(event),
    'SELECT slug, agent, scope, version, installed_at FROM user_installed_skills WHERE user_id = ? ORDER BY slug, agent LIMIT ?',
    user.id,
    MY_INSTALLED_MAX,
  )
})
