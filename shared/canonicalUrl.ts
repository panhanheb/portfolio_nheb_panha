/*
 * One address per page, so search engines and shared links never see two copies:
 *
 *   https://www.nhebpanha.cyou/about?x=1  ->  https://nhebpanha.cyou/about?x=1
 *   http://nhebpanha.cyou/about           ->  https://nhebpanha.cyou/about
 *   http://www.km.nhebpanha.cyou/         ->  https://km.nhebpanha.cyou/
 *
 * One hop, path and query kept. Local development (localhost, *.localhost, 127.0.0.1) is left
 * alone: it runs over plain http. Applied by server/middleware/canonicalHost.ts.
 */

const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/

/** The canonical URL when `href` is a www or http copy, otherwise null (serve it as it is). */
export const canonicalRedirect = (href: string): string | null => {
  let url: URL
  try { url = new URL(href) } catch { return null }
  const host = url.hostname.toLowerCase()
  if (LOCAL_HOST.test(host)) return null
  const www = host.startsWith('www.') && host.length > 4
  const insecure = url.protocol === 'http:'
  if (!www && !insecure) return null
  url.protocol = 'https:'
  url.hostname = www ? host.slice(4) : host
  url.port = ''
  return url.href
}
