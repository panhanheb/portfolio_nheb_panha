import type { H3Event } from 'h3'

/*
 * Images uploaded in /admin (binding MEDIA in wrangler.jsonc), served at /media/<key>.
 * MEDIA is a Workers KV namespace: free, with nothing to switch on. It can also be an R2 bucket
 * (R2 must first be enabled in the Cloudflare dashboard): change the binding in wrangler.jsonc
 * from kv_namespaces to r2_buckets, keep the name MEDIA, and copy the images over. This file
 * works with either.
 */

export interface StoredMedia {
  body: ReadableStream
  contentType: string
  etag: string
}

export interface MediaStore {
  get(key: string): Promise<StoredMedia | null>
  put(key: string, data: Uint8Array, contentType: string): Promise<void>
}

interface KVNamespace {
  getWithMetadata<M>(key: string, options: { type: 'stream'; cacheTtl?: number }): Promise<{ value: ReadableStream | null; metadata: M | null }>
  put(key: string, value: Uint8Array | ArrayBuffer | string, options?: { metadata?: unknown }): Promise<void>
}

interface R2Bucket {
  get(key: string): Promise<{ body: ReadableStream; httpEtag: string; httpMetadata?: { contentType?: string } } | null>
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>
}

/** Keys never change (every upload gets a new one), so their ETag can come from the key. */
const keyEtag = async (key: string) => `"${(await sha256Hex(key)).slice(0, 32)}"`

const fromKV = (kv: KVNamespace): MediaStore => ({
  async get(key) {
    // KV keeps a hot copy at the edge for a day; images never change under the same key.
    const { value, metadata } = await kv.getWithMetadata<{ contentType?: string }>(key, { type: 'stream', cacheTtl: 86_400 })
    if (!value) return null
    return { body: value, contentType: metadata?.contentType || 'application/octet-stream', etag: await keyEtag(key) }
  },
  async put(key, data, contentType) {
    await kv.put(key, data, { metadata: { contentType } })
  },
})

const fromR2 = (bucket: R2Bucket): MediaStore => ({
  async get(key) {
    const object = await bucket.get(key)
    if (!object) return null
    return { body: object.body, contentType: object.httpMetadata?.contentType || 'application/octet-stream', etag: object.httpEtag }
  },
  async put(key, data, contentType) {
    await bucket.put(key, data, { httpMetadata: { contentType, cacheControl: 'public, max-age=31536000, immutable' } })
  },
})

/** The image store; a 503 when MEDIA isn't bound. */
export const useMedia = (event: H3Event): MediaStore => {
  const binding = cloudflareEnv(event).MEDIA as KVNamespace | R2Bucket | undefined
  if (!binding) {
    throw createError({ statusCode: 503, statusMessage: 'Storage unavailable', message: 'Image storage isn\'t connected (binding "MEDIA" in wrangler.jsonc).' })
  }
  return 'getWithMetadata' in binding ? fromKV(binding) : fromR2(binding)
}

/** A safe media key: "folder/sub/1700000000000-name.png" (no empty, "." or ".." segments). */
export const isMediaKey = (key: string) =>
  key.length > 0 && key.length <= 300 && /^[a-z0-9][a-z0-9._/-]*$/.test(key) && key.split('/').every(s => s && s !== '.' && s !== '..')
