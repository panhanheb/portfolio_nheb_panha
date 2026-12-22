/**
 * POST /api/auth/login { email, password } -> sign in to /admin with the password from
 * admin_users (set with scripts/admin-password.mjs). The same answer for a wrong email and a
 * wrong password, so the form can't be used to find out who is an admin.
 */
export default defineEventHandler(async (event) => {
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : ''
  const password = typeof body.password === 'string' ? body.password.slice(0, PASSWORD_MAX) : ''
  if (!email || !password) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Enter your email and password.' })

  const db = useDB(event)
  const row = await firstRow<{ email: string; password_hash: string | null }>(db, 'SELECT email, password_hash FROM admin_users WHERE email = ?', email)
    .catch(e => failWithDb(e))
  // Without an admin row, check a dummy hash anyway so both answers take as long.
  const ok = await verifyPassword(password, row?.password_hash ?? 'pbkdf2-sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')
  if (!row?.password_hash || !ok) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: 'Wrong email or password.' })
  }

  await createSession(event, { adminEmail: row.email })
  return { admin: { email: row.email } }
})
