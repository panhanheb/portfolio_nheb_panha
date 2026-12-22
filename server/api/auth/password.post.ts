/**
 * POST /api/auth/password { password } (admin) -> set a new password for the signed-in admin's
 * email (also when they signed in with GitHub). Other browsers signed in with the old password
 * are signed out; this one stays signed in.
 */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const password = typeof body.password === 'string' ? body.password : ''
  if (password.length < PASSWORD_MIN) throw createError({ statusCode: 422, statusMessage: 'Invalid password', message: `Use at least ${PASSWORD_MIN} characters.` })
  if (password.length > PASSWORD_MAX) throw createError({ statusCode: 422, statusMessage: 'Invalid password', message: `Use at most ${PASSWORD_MAX} characters.` })

  const db = useDB(event)
  const session = await getAuthSession(event)
  try {
    await db.batch([
      sql(db, 'UPDATE admin_users SET password_hash = ? WHERE email = ?', await hashPassword(password), admin.email),
      sql(db, 'DELETE FROM sessions WHERE admin_email = ? AND token_hash <> ?', admin.email, session?.tokenHash ?? ''),
    ])
  } catch (e) {
    failWithDb(e)
  }
  return { ok: true }
})
