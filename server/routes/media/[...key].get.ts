/**
 * GET /media/<key> -> an image uploaded in /admin (server/api/admin/upload.post.ts), from the
 * MEDIA store (server/utils/media.ts). Keys never change (each upload gets a new one), so
 * browsers and Cloudflare may cache them for a year.
 */
export default defineEventHandler(async (event) => {
  const key = decodeURIComponent(getRouterParam(event, 'key') ?? '')
  if (!isMediaKey(key)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const media = await useMedia(event).get(key)
  if (!media) throw createError({ statusCode: 404, statusMessage: 'Not found' })

  const headers = new Headers({
    'content-type': media.contentType,
    etag: media.etag,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    // Only images are uploaded; never let a stored file run as a page.
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  })
  if (getRequestHeader(event, 'if-none-match') === media.etag) {
    await media.body.cancel().catch(() => {})
    return new Response(null, { status: 304, headers })
  }
  return new Response(media.body, { headers })
})
