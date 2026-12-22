/*
 * Sign-in uses a cookie (server/utils/auth.ts), so a write to the API must come from this
 * site's own pages. Browsers send an Origin header with every POST / PUT / PATCH / DELETE; when it
 * names another host the request is refused. Requests without one (the panha-skills CLI,
 * GitHub's webhook) carry no cookie and are checked by their own endpoints.
 */
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS'])

export default defineEventHandler((event) => {
  if (SAFE.has(event.method.toUpperCase())) return
  if (!(event.path.split('?')[0] ?? '').startsWith('/api/')) return
  const origin = getRequestHeader(event, 'origin')
  if (!origin) return
  let host = ''
  try {
    host = new URL(origin).host
  } catch {
    /* "null" or garbage: refused below */
  }
  if (host !== getRequestURL(event).host) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'Cross-site requests are not allowed.' })
  }
})
