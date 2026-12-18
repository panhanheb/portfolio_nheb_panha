import { canonicalRedirect } from '#shared/canonicalUrl'

/*
 * Sends www.nhebpanha.cyou and plain-http requests to https://nhebpanha.cyou (or the same
 * subdomain over https), see shared/canonicalUrl.ts. Runs before every other middleware
 * (alphabetical order), so a redirect costs no rate-limit hit.
 *
 * On Cloudflare it reads the URL the Worker received, not X-Forwarded-* headers a client can set.
 * The www route in wrangler.jsonc is what brings www requests to the Worker at all. Static files
 * (public/ and /_nuxt/) are served before Nitro runs, so they aren't redirected; once the pages
 * redirect, nothing links to them on www.
 *
 * This used to live in worker-entry.js, which Cloudflare's builds never deployed: Nitro writes
 * its own wrangler config there and replaces `main` with its index.mjs.
 */
export default defineEventHandler((event) => {
  const raw = (event.context as any).cloudflare?.request?.url as string | undefined
  const target = canonicalRedirect(raw ?? getRequestURL(event).href)
  if (!target) return
  // 301 for page loads; 308 keeps the method and body of anything else (a form, an API call).
  const status = event.method === 'GET' || event.method === 'HEAD' ? 301 : 308
  return sendRedirect(event, target, status)
})
