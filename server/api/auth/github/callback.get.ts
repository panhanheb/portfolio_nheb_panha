/**
 * GET /api/auth/github/callback?code&state -> finish "Continue with GitHub": check the state,
 * swap the code for a token, read the account and its verified emails, save the account in
 * `users` and start a session. Then back to the page the sign-in started from. Failures land
 * there too, with ?auth_error=<reason>.
 */
interface GitHubUser { id: number; login: string; name: string | null; avatar_url: string | null }
interface GitHubEmail { email: string; verified: boolean; primary: boolean }

const GITHUB_HEADERS = { accept: 'application/vnd.github+json', 'user-agent': 'nhebpanha-site', 'x-github-api-version': '2022-11-28' }

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const saved = getCookie(event, 'oauth_state') ?? ''
  deleteCookie(event, 'oauth_state', cookieOptions(event, 0, '/api/auth/github'))
  const [state, savedReturn] = saved.split('|')
  const returnTo = safeReturnPath(savedReturn)
  const fail = (reason: string) => sendRedirect(event, withAuthError(returnTo, reason), 302)

  const oauth = githubOAuth(event)
  if (!oauth) return fail('github_not_configured')
  if (query.error) return fail('github_cancelled')
  if (!state || typeof query.state !== 'string' || query.state !== state || typeof query.code !== 'string') return fail('github_state')

  let account: GitHubUser
  let emails: string[]
  try {
    const tokenRes = await $fetch<{ access_token?: string; error?: string }>('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json' },
      body: { client_id: oauth.clientId, client_secret: oauth.clientSecret, code: query.code, redirect_uri: githubCallbackUrl(event) },
    })
    if (!tokenRes.access_token) throw new Error(tokenRes.error || 'no access token')
    const headers = { ...GITHUB_HEADERS, authorization: `Bearer ${tokenRes.access_token}` }
    const [user, list] = await Promise.all([
      $fetch<GitHubUser>('https://api.github.com/user', { headers }),
      $fetch<GitHubEmail[]>('https://api.github.com/user/emails', { headers }).catch(() => [] as GitHubEmail[]),
    ])
    account = user
    const verified = list.filter(e => e.verified && typeof e.email === 'string')
    // Primary first, so it becomes the account's email.
    emails = [...verified.filter(e => e.primary), ...verified.filter(e => !e.primary)].map(e => e.email.toLowerCase()).slice(0, 20)
  } catch (e) {
    console.warn('[auth] GitHub sign-in failed:', e instanceof Error ? e.message : e)
    return fail('github_failed')
  }
  if (!Number.isSafeInteger(account?.id)) return fail('github_failed')

  const db = useDB(event)
  const profile = {
    login: String(account.login ?? '').slice(0, 100),
    name: String(account.name || account.login || '').slice(0, 200),
    email: emails[0] ?? null,
    emails: JSON.stringify(emails),
    avatar: typeof account.avatar_url === 'string' && /^https:\/\//.test(account.avatar_url) ? account.avatar_url : null,
  }
  try {
    // The same GitHub account as before; else an account moved over from Supabase with one of
    // these emails and no GitHub link yet (it keeps its favorites); else a new account.
    let row = await firstRow<{ id: string }>(db, 'SELECT id FROM users WHERE github_id = ?', account.id)
    if (!row && emails.length) {
      row = await firstRow<{ id: string }>(db, `SELECT id FROM users WHERE github_id IS NULL AND email IN (${placeholders(emails.length)}) LIMIT 1`, ...emails)
    }
    const id = row?.id ?? newId()
    if (row) {
      await runSql(
        db,
        'UPDATE users SET github_id = ?, login = ?, name = ?, email = ?, emails = ?, avatar_url = ?, updated_at = ? WHERE id = ?',
        account.id, profile.login, profile.name, profile.email, profile.emails, profile.avatar, nowIso(), id,
      )
    } else {
      await runSql(
        db,
        'INSERT INTO users (id, github_id, login, name, email, emails, avatar_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id, account.id, profile.login, profile.name, profile.email, profile.emails, profile.avatar,
      )
    }
    await createSession(event, { userId: id })
  } catch (e) {
    console.error('[auth] could not save the GitHub sign-in:', e)
    return fail('github_failed')
  }
  return sendRedirect(event, returnTo, 302)
})
