/**
 * GET /api/auth/github?returnTo=/path -> start "Continue with GitHub". GitHub sends the browser
 * back to /api/auth/github/callback on this same host (the OAuth app's callback URL is
 * https://<main domain>/api/auth/github/callback; GitHub also accepts it on subdomains).
 */
export default defineEventHandler((event) => {
  const oauth = githubOAuth(event)
  const returnTo = safeReturnPath(getQuery(event).returnTo)
  if (!oauth) return sendRedirect(event, withAuthError(returnTo, 'github_not_configured'), 302)

  const state = randomToken(24)
  setCookie(event, 'oauth_state', `${state}|${returnTo}`, cookieOptions(event, 600, '/api/auth/github'))

  const url = new URL('https://github.com/login/oauth/authorize')
  url.searchParams.set('client_id', oauth.clientId)
  url.searchParams.set('redirect_uri', githubCallbackUrl(event))
  url.searchParams.set('scope', 'read:user user:email')
  url.searchParams.set('state', state)
  return sendRedirect(event, url.toString(), 302)
})
