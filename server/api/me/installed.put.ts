/**
 * PUT /api/me/installed { rows: [{ slug, agent, scope, version, installed_at }] } (signed in)
 * -> add or update these rows (one per skill, agent and scope). Other rows are kept; the
 * dashboard deletes the ones the CLI no longer reports with POST /api/me/installed/remove.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  if (!Array.isArray(body.rows)) throw badList('Send the installed skills as { rows: [...] }.')
  if (body.rows.length > MY_INSTALLED_MAX) throw badList(`Send at most ${MY_INSTALLED_MAX} rows.`)
  const rows = body.rows.map(readInstalledRow)
  if (rows.some(r => !r)) throw badList('A row is not valid (slug, agent and scope are required).')
  if (!rows.length) return { ok: true }

  const db = useDB(event)
  const now = nowIso()
  try {
    await db.batch([
      ...(rows as InstalledRow[]).map(r => sql(
        db,
        `INSERT INTO user_installed_skills (user_id, slug, agent, scope, version, installed_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, slug, agent, scope)
         DO UPDATE SET version = excluded.version, installed_at = excluded.installed_at, updated_at = excluded.updated_at`,
        user.id, r.slug, r.agent, r.scope, r.version, r.installed_at, now,
      )),
      // Keep each account to the newest MY_INSTALLED_MAX rows.
      sql(
        db,
        `DELETE FROM user_installed_skills WHERE user_id = ? AND rowid NOT IN (
           SELECT rowid FROM user_installed_skills WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?)`,
        user.id, user.id, MY_INSTALLED_MAX,
      ),
    ])
  } catch (e) {
    failWithDb(e)
  }
  return { ok: true }
})
