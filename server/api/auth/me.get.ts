/**
 * GET /api/auth/me -> who is signed in on this site:
 *   { user: GitHub account | null, admin: { email } | null, github: GitHub sign-in available }
 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  const session = await getAuthSession(event)
  const email = await adminEmailOf(event, session)
  const user = session?.user
  return {
    user: user ? { id: user.id, login: user.login, name: user.name, email: user.email, avatar: user.avatar } : null,
    admin: email ? { email } : null,
    github: !!githubOAuth(event),
  }
})
