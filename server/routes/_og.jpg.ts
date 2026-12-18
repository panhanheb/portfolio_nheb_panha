import type { H3Event } from 'h3'
import { CAPTURE_FLAG, SHARE_IMAGE, isSharePath, shareImageUrl } from '#shared/shareImage'
import type { Site } from '../utils/pageHead'

/*
 * GET /_og.jpg?path=/about: the link preview of a page (its og:image, see server/plugins/localeHead.ts),
 * on any of the sites. It is a screenshot of the page itself, taken by Cloudflare Browser Run
 * (the BROWSER binding in wrangler.jsonc) and kept in the edge cache for a day, so it follows
 * whatever the page shows.
 *
 * Unknown or private pages, and any failure (no binding under `nuxt dev`, the plan's browser
 * quota used up, a capture slower than link-preview crawlers wait), get the fixed screenshot of
 * the site's home page from public/image/og/ instead. A slow capture still finishes in the
 * background and is cached for the next request.
 */

interface BrowserBinding {
  quickAction: (action: 'screenshot', options: Record<string, unknown>) => Promise<Response>
}
interface AssetsBinding {
  fetch: (input: URL | string) => Promise<Response>
}

/** A live screenshot is reused for a day; the fallback only briefly, so the next try comes soon. */
const LIVE_TTL = 60 * 60 * 24
const FALLBACK_TTL = 60 * 10
/** Crawlers stop waiting for an image after several seconds. */
const WAIT_MS = 8_000
/** Captures per client IP and minute; cached images don't count. */
const CAPTURE_RULE = { name: 'og-capture', limit: 10, windowMs: 60_000 }

/** One capture per page at a time in this isolate: concurrent requests share it. */
const inflight = new Map<string, Promise<ArrayBuffer | null>>()

const jpeg = (bytes: ArrayBuffer, ttl: number) =>
  new Response(bytes, { headers: { 'content-type': 'image/jpeg', 'cache-control': `public, max-age=${ttl}` } })

const bindings = (event: H3Event) =>
  ((event.context as any).cloudflare?.env ?? {}) as { BROWSER?: BrowserBinding; ASSETS?: AssetsBinding }

/** The site's fixed screenshot, from the static assets (or a redirect to it where there are none). */
const fallback = async (event: H3Event, site: Site) => {
  const file = fallbackShareImage(site)
  const assets = bindings(event).ASSETS
  if (assets) {
    const res = await assets.fetch(new URL(file, site.origin)).catch(() => null)
    if (res?.ok) return new Response(res.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': `public, max-age=${FALLBACK_TTL}` } })
  }
  setHeader(event, 'cache-control', `public, max-age=${FALLBACK_TTL}`)
  return sendRedirect(event, file, 302)
}

/** A JPEG of `url` at the link-preview size, or null when the capture fails. */
const capture = async (browser: BrowserBinding, url: string): Promise<ArrayBuffer | null> => {
  try {
    const res = await browser.quickAction('screenshot', {
      url,
      viewport: { width: SHARE_IMAGE.width, height: SHARE_IMAGE.height },
      // The sites keep few connections open once loaded; then give fonts and images a moment to paint.
      gotoOptions: { waitUntil: 'networkidle2', timeout: 20_000 },
      waitForTimeout: 1_000,
      screenshotOptions: { type: 'jpeg', quality: 82 },
    })
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) {
      console.warn(`[og] screenshot of ${url} failed: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`)
      return null
    }
    return await res.arrayBuffer()
  } catch (error) {
    console.warn(`[og] screenshot of ${url} failed:`, error)
    return null
  }
}

export default defineEventHandler(async event => {
  const site = siteForRequest(event)
  const asked = String(getQuery(event).path ?? '/')
  const path = isSharePath(asked) ? await sharePagePath(event, site, asked) : null
  if (!path) return fallback(event, site)

  // One cache entry per page, whatever else is in the query string.
  const key = shareImageUrl(site.origin, path)
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default
  const hit = await cache?.match(key).catch(() => undefined)
  if (hit) return hit

  const browser = bindings(event).BROWSER
  if (typeof browser?.quickAction !== 'function') return fallback(event, site)

  let shot = inflight.get(key)
  if (!shot) {
    try {
      await enforceRateLimit(event, CAPTURE_RULE)
    } catch {
      return fallback(event, site)
    }
    const url = `${site.origin}${path}?${CAPTURE_FLAG}`
    shot = capture(browser, url)
      .then(async bytes => {
        if (bytes && cache) await cache.put(key, jpeg(bytes, LIVE_TTL)).catch(() => {})
        return bytes
      })
      .finally(() => inflight.delete(key))
    inflight.set(key, shot)
    event.waitUntil(shot)
  }

  const bytes = await Promise.race([shot, new Promise<null>(resolve => setTimeout(() => resolve(null), WAIT_MS))])
  return bytes ? jpeg(bytes, LIVE_TTL) : fallback(event, site)
})
