/**
 * Link-preview images (og:image) for Telegram, Facebook, LinkedIn, X, WhatsApp...: a live
 * screenshot of the page itself, served by server/routes/_og.jpg.ts. Shared by the HTML head
 * (server/plugins/localeHead.ts), that route and the tests.
 */

/** Size of the screenshots: the 1.91:1 image every major app shows full width. */
export const SHARE_IMAGE = { width: 1200, height: 630 } as const

/**
 * Query flag the screenshot browser adds to the page URL. The head script in nuxt.config.ts then
 * renders the page dark, without motion and with the portrait clear, so the capture is the settled page.
 */
export const CAPTURE_FLAG = 'og-capture'

/** "/about/" -> "/about", "" -> "/": the form used in screenshot URLs and their cache keys. */
export const normalizeSharePath = (path: string): string =>
  `/${(path.split(/[?#]/)[0] ?? '').replace(/^\/+|\/+$/g, '')}`

/** Paths a screenshot may be taken of: plain page paths, nothing that could leave the site. */
export const isSharePath = (path: string): boolean =>
  path.length <= 200 && /^\/[\w\-./%]*$/.test(path) && !path.includes('//') && !path.includes('..')

/** URL of the live screenshot of `path` on the site at `origin`. */
export const shareImageUrl = (origin: string, path: string): string => {
  const p = normalizeSharePath(path)
  return p === '/' ? `${origin}/_og.jpg` : `${origin}/_og.jpg?path=${encodeURIComponent(p).replace(/%2F/g, '/')}`
}
