import type { H3Event } from 'h3'

/*
 * Sign-in for /admin and for developer accounts on the skills site, kept in D1
 * (migrations/0001_init.sql: admin_users, users, sessions).
 *
 *   - Admin password: the email + PBKDF2 hash in admin_users (scripts/admin-password.mjs sets it).
 *   - GitHub: any GitHub account can sign in to the skills site (favorites, installed skills).
 *     It is also an admin when one of its verified emails is listed in admin_users.
 *
 * A session is a random token in an HttpOnly cookie ("sid", per host: /admin on the main domain
 * and the skills site each have their own); only the token's SHA-256 is stored. Writes from the
 * browser are also checked for a same-site Origin (server/middleware/sameOrigin.ts).
 */

export const SESSION_COOKIE = 'sid'
const SESSION_DAYS = 30
/** Cloudflare Workers allow at most 100,000 PBKDF2 iterations. */
export const PBKDF2_ITERATIONS = 100_000

export interface AuthUser {
  id: string
  login: string | null
  name: string
  email: string | null
  /** Verified emails (lowercase). */
  emails: string[]
  avatar: string | null
}

export interface AuthSession {
  tokenHash: string
  /** The GitHub account, for GitHub sign-ins. */
  user: AuthUser | null
  /** The admin email, for password sign-ins. */
  adminEmail: string | null
}

/* -------------------------------- Encoding -------------------------------- */

const toB64url = (bytes: Uint8Array) => {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromB64url = (text: string) => {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), c => c.charCodeAt(0))
}

/** A random URL-safe token (32 bytes = 256 bits by default). */
export const randomToken = (bytes = 32) => toB64url(crypto.getRandomValues(new Uint8Array(bytes)))

export const sha256Hex = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')

const sameBytes = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}

/* -------------------------------- Passwords ------------------------------- */

const pbkdf2 = async (password: string, salt: Uint8Array<ArrayBuffer>, iterations: number, bytes: number) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, bytes * 8)
  return new Uint8Array(bits)
}

/** "pbkdf2-sha256$<iterations>$<salt>$<hash>" (base64url); scripts/admin-password.mjs writes the same format. */
export const hashPassword = async (password: string, iterations = PBKDF2_ITERATIONS) => {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2-sha256$${iterations}$${toB64url(salt)}$${toB64url(await pbkdf2(password, salt, iterations, 32))}`
}

export const verifyPassword = async (password: string, stored: string | null | undefined) => {
  const [scheme, iter, salt, hash] = (stored ?? '').split('$')
  const iterations = Number(iter)
  if (scheme !== 'pbkdf2-sha256' || !salt || !hash || !Number.isInteger(iterations) || iterations < 1 || iterations > PBKDF2_ITERATIONS) return false
  try {
    const expected = fromB64url(hash)
    return sameBytes(await pbkdf2(password, fromB64url(salt), iterations, expected.length), expected)
  } catch {
    return false
  }
}

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 200

/* --------------------------------- Cookies -------------------------------- */

const isHttps = (event: H3Event) => getRequestURL(event).protocol === 'https:'

export const cookieOptions = (event: H3Event, maxAge: number, path = '/') => ({
  httpOnly: true,
  secure: isHttps(event),
  sameSite: 'lax' as const,
  path,
  maxAge,
})

/** A path on this site to return to after signing in (anything else becomes "/"). */
export const safeReturnPath = (value: unknown) => {
  const path = typeof value === 'string' ? value : ''
  return /^\/(?![/\\])[^\s]*$/.test(path) && path.length <= 500 ? path : '/'
}

/** The return path with ?auth_error=<reason> added (before any #hash), for the page to explain. */
export const withAuthError = (path: string, reason: string) => {
  const [base = '/', hash] = path.split('#', 2)
  return `${base}${base.includes('?') ? '&' : '?'}auth_error=${encodeURIComponent(reason)}${hash !== undefined ? `#${hash}` : ''}`
}

/* -------------------------------- Sessions -------------------------------- */

/** Start a session for a GitHub account (userId) or an admin's password sign-in (adminEmail). */
export const createSession = async (event: H3Event, who: { userId: string } | { adminEmail: string }) => {
  const db = useDB(event)
  const token = randomToken()
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString()
  await runSql(
    db,
    'INSERT INTO sessions (token_hash, user_id, admin_email, expires_at) VALUES (?, ?, ?, ?)',
    await sha256Hex(token),
    'userId' in who ? who.userId : null,
    'adminEmail' in who ? who.adminEmail : null,
    expires,
  )
  setCookie(event, SESSION_COOKIE, token, cookieOptions(event, SESSION_DAYS * 86_400))
  // Tidy up now and then: expired sessions are never valid anyway.
  if (Math.random() < 0.2) await runSql(db, 'DELETE FROM sessions WHERE expires_at < ?', nowIso()).catch(() => {})
  event.context.auth = undefined
}

/** The signed-in session, or null. Read once per request. */
export const getAuthSession = async (event: H3Event): Promise<AuthSession | null> => {
  if (event.context.auth !== undefined) return event.context.auth as AuthSession | null
  let session: AuthSession | null = null
  const token = getCookie(event, SESSION_COOKIE)
  const db = getDB(event)
  if (token && /^[\w-]{20,100}$/.test(token) && db) {
    try {
      const tokenHash = await sha256Hex(token)
      const row = await firstRow(
        db,
        `SELECT s.admin_email, s.expires_at, u.id, u.login, u.name, u.email, u.emails, u.avatar_url
         FROM sessions s LEFT JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`,
        tokenHash,
      )
      if (row && String(row.expires_at) > nowIso()) {
        session = {
          tokenHash,
          adminEmail: row.admin_email ? String(row.admin_email) : null,
          user: row.id
            ? {
                id: String(row.id),
                login: row.login ? String(row.login) : null,
                name: String(row.name || row.login || 'Developer'),
                email: row.email ? String(row.email) : null,
                emails: jsonArray<string>(row.emails).filter(e => typeof e === 'string'),
                avatar: typeof row.avatar_url === 'string' && /^https:\/\//.test(row.avatar_url) ? row.avatar_url : null,
              }
            : null,
        }
      }
    } catch (e) {
      console.warn('[auth] could not read the session:', e instanceof Error ? e.message : e)
    }
  }
  event.context.auth = session
  return session
}

/** End this browser's session. */
export const endSession = async (event: H3Event) => {
  const session = await getAuthSession(event)
  const db = getDB(event)
  if (session && db) await runSql(db, 'DELETE FROM sessions WHERE token_hash = ?', session.tokenHash).catch(() => {})
  deleteCookie(event, SESSION_COOKIE, cookieOptions(event, 0))
  event.context.auth = null
}

/** The admin_users email this session signs in as, or null when it isn't an admin. */
export const adminEmailOf = async (event: H3Event, session: AuthSession | null): Promise<string | null> => {
  if (!session) return null
  const candidates = session.adminEmail ? [session.adminEmail] : (session.user?.emails ?? [])
  const db = getDB(event)
  if (!candidates.length || !db) return null
  const row = await firstRow<{ email: string }>(
    db,
    `SELECT email FROM admin_users WHERE email IN (${placeholders(candidates.length)}) LIMIT 1`,
    ...candidates,
  ).catch(() => null)
  return row?.email ?? null
}

export interface AdminIdentity {
  email: string
  /** The GitHub account when signed in with GitHub. */
  userId: string | null
}

/** A signed-in admin, or a 401 / 403 the dashboard turns into "sign in again". */
export const requireAdmin = async (event: H3Event): Promise<AdminIdentity> => {
  if (event.context.admin) return event.context.admin as AdminIdentity
  const session = await getAuthSession(event)
  if (!session) throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: 'Your session has ended. Sign in again.' })
  const email = await adminEmailOf(event, session)
  if (!email) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'This account is not an admin.' })
  const admin: AdminIdentity = { email, userId: session.user?.id ?? null }
  event.context.admin = admin
  return admin
}

/** A signed-in GitHub account (skills site), or a 401. */
export const requireUser = async (event: H3Event): Promise<AuthUser> => {
  const user = (await getAuthSession(event))?.user
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: 'Sign in to sync your skills.' })
  return user
}

/* --------------------------------- GitHub --------------------------------- */

/** The GitHub OAuth app (NUXT_GITHUB_CLIENT_ID / NUXT_GITHUB_CLIENT_SECRET), or null when not set up. */
export const githubOAuth = (event: H3Event) => {
  const config = useRuntimeConfig(event)
  const clientId = String(config.githubClientId || '')
  const clientSecret = String(config.githubClientSecret || '')
  return clientId && clientSecret ? { clientId, clientSecret } : null
}

/** Where GitHub sends the browser back: on the same host the sign-in started from. */
export const githubCallbackUrl = (event: H3Event) => `${getRequestURL(event).origin}/api/auth/github/callback`
