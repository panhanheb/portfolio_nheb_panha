/**
 * POST /api/me/installed/remove (signed in)
 *   { items: [{ slug, agent, scope }] } -> remove these rows
 *   { all: true }                       -> remove every row of this account
 * (A POST, not a DELETE: the Workers runtime doesn't pass a DELETE request's body through Nitro.)
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const db = useDB(event)

  if (body.all === true) {
    await runSql(db, 'DELETE FROM user_installed_skills WHERE user_id = ?', user.id)
    return { ok: true }
  }
  if (!Array.isArray(body.items) || !body.items.length) throw badList('Send { items: [...] } or { all: true }.')
  if (body.items.length > MY_INSTALLED_MAX) throw badList(`Send at most ${MY_INSTALLED_MAX} rows.`)
  const items = body.items.map(readInstalledKey)
  if (items.some(i => !i)) throw badList('A row is not valid (slug, agent and scope are required).')

  await db.batch((items as InstalledKey[]).map(i => sql(
    db,
    'DELETE FROM user_installed_skills WHERE user_id = ? AND slug = ? AND agent = ? AND scope = ?',
    user.id, i.slug, i.agent, i.scope,
  )))
  return { ok: true }
})
