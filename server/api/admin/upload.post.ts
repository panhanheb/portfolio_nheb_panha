/**
 * POST /api/admin/upload (admin, multipart: file, folder) -> store an image (server/utils/media.ts)
 * and return its public URL: { url: "https://<site>/media/<folder>/<time>-<name>.<ext>" }, served
 * by server/routes/media/[...key].get.ts. PNG, JPEG, WebP, GIF or AVIF, up to 5 MB.
 */
const TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}
const MAX_BYTES = 5 * 1024 * 1024

/** The first bytes of each image type, so a renamed file can't pass as an image. */
const looksLike = (type: string, b: Uint8Array) => {
  const at = (offset: number, ...bytes: number[]) => bytes.every((v, i) => b[offset + i] === v)
  switch (type) {
    case 'image/png': return at(0, 0x89, 0x50, 0x4e, 0x47)
    case 'image/jpeg': return at(0, 0xff, 0xd8, 0xff)
    case 'image/gif': return at(0, 0x47, 0x49, 0x46, 0x38)
    case 'image/webp': return at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)
    case 'image/avif': return at(4, 0x66, 0x74, 0x79, 0x70)
    default: return false
  }
}

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BYTES + 64 * 1024) {
    throw createError({ statusCode: 413, statusMessage: 'Too large', message: 'The limit is 5 MB.' })
  }
  const parts = (await readMultipartFormData(event)) ?? []
  const file = parts.find(p => p.name === 'file' && p.filename)
  const folderPart = parts.find(p => p.name === 'folder')
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Choose an image to upload.' })

  const type = String(file.type || '').toLowerCase()
  const ext = TYPES[type]
  if (!ext || !looksLike(type, file.data)) throw createError({ statusCode: 415, statusMessage: 'Unsupported', message: 'Please choose a PNG, JPG, WebP, GIF or AVIF image.' })
  if (file.data.byteLength > MAX_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Too large', message: `That image is ${(file.data.byteLength / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.` })
  }

  // "blog/content", "docs/flutter": lowercase path segments only.
  const folder = (folderPart?.data ? new TextDecoder().decode(folderPart.data) : 'uploads')
    .toLowerCase()
    .split('/')
    .map(s => s.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''))
    .filter(Boolean)
    .slice(0, 4)
    .join('/') || 'uploads'
  const base = String(file.filename).replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'image'
  const key = `${folder}/${Date.now()}-${base}.${ext}`

  await useMedia(event).put(key, file.data, type)
  return { url: `${getSiteLocale(event).origins.en}/media/${key}` }
})
