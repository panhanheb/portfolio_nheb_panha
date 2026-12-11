/*
 * A small, defensive reader for (uncompressed) tar archives: enough for the GitHub repository
 * archives that the registry server and the panha-skills CLI download (codeload.github.com).
 * Runs anywhere (Cloudflare Workers, Node): plain Uint8Array in, entries out. Gzip is
 * undone by the caller (DecompressionStream in the Worker, zlib in Node).
 *
 * Understands ustar headers, pax extended headers (long paths, and the global header where
 * GitHub stores the commit id) and GNU long names. Links, devices and other special entries
 * are returned as type "other" so callers can skip them; nothing here touches a file system.
 */

export interface TarEntry {
  /** Path as stored in the archive, forward slashes, no leading "./". */
  path: string
  type: 'file' | 'directory' | 'other'
  data: Uint8Array
}

export interface TarOptions {
  /** Only keep entries whose path passes this test (others are skipped without copying). */
  filter?: (path: string) => boolean
  /** Stop with an error past this many entries (default 20 000). */
  maxEntries?: number
  /** Refuse any kept file bigger than this (default 5 MB). */
  maxFileBytes?: number
  /** Refuse when kept files add up to more than this (default 50 MB). */
  maxTotalBytes?: number
}

export interface TarResult {
  entries: TarEntry[]
  /** pax global header "comment": the commit id in GitHub archives. */
  comment?: string
}

export class TarError extends Error {}

const BLOCK = 512
const decoder = new TextDecoder('utf-8')

const readString = (buf: Uint8Array, start: number, length: number) => {
  const slice = buf.subarray(start, start + length)
  const end = slice.indexOf(0)
  return decoder.decode(end === -1 ? slice : slice.subarray(0, end))
}

const readOctal = (buf: Uint8Array, start: number, length: number) => {
  const text = readString(buf, start, length).trim()
  if (!text) return 0
  if (!/^[0-7]+$/.test(text)) throw new TarError('Corrupt archive: bad number in a header.')
  return parseInt(text, 8)
}

const isZeroBlock = (buf: Uint8Array, offset: number) => {
  for (let i = offset; i < offset + BLOCK; i++) if (buf[i] !== 0) return false
  return true
}

/** pax records: "<length> <key>=<value>\n" repeated. */
const parsePax = (data: Uint8Array): Record<string, string> => {
  const out: Record<string, string> = {}
  let i = 0
  while (i < data.length) {
    let space = i
    while (space < data.length && data[space] !== 0x20) space++
    const length = parseInt(decoder.decode(data.subarray(i, space)), 10)
    if (!length || length < 0 || i + length > data.length) break
    const record = decoder.decode(data.subarray(space + 1, i + length - 1)) // drop the trailing "\n"
    const eq = record.indexOf('=')
    if (eq > 0) out[record.slice(0, eq)] = record.slice(eq + 1)
    i += length
  }
  return out
}

const normalize = (path: string) => path.replace(/^\.\//, '').replace(/\/+$/, '')

export const readTar = (buf: Uint8Array, options: TarOptions = {}): TarResult => {
  const maxEntries = options.maxEntries ?? 20_000
  const maxFileBytes = options.maxFileBytes ?? 5 * 1024 * 1024
  const maxTotalBytes = options.maxTotalBytes ?? 50 * 1024 * 1024

  const entries: TarEntry[] = []
  let comment: string | undefined
  let nextPax: Record<string, string> = {}
  let nextLongName: string | undefined
  let total = 0
  let seen = 0
  let offset = 0

  while (offset + BLOCK <= buf.length) {
    if (isZeroBlock(buf, offset)) break // end of archive
    if (++seen > maxEntries) throw new TarError('The archive has too many entries.')

    const size = readOctal(buf, offset + 124, 12)
    const typeflag = String.fromCharCode(buf[offset + 156] || 0x30)
    const magic = readString(buf, offset + 257, 6)
    const prefix = magic.startsWith('ustar') ? readString(buf, offset + 345, 155) : ''
    const name = readString(buf, offset + 0, 100)
    const dataStart = offset + BLOCK
    const dataEnd = dataStart + size
    if (dataEnd > buf.length) throw new TarError('The archive is truncated.')
    const data = buf.subarray(dataStart, dataEnd)
    offset = dataStart + Math.ceil(size / BLOCK) * BLOCK

    if (typeflag === 'g') {
      const pax = parsePax(data)
      if (pax.comment) comment = pax.comment
      continue
    }
    if (typeflag === 'x') {
      nextPax = parsePax(data)
      continue
    }
    if (typeflag === 'L') {
      nextLongName = readString(data, 0, data.length)
      continue
    }

    const rawPath = nextPax.path ?? nextLongName ?? (prefix ? `${prefix}/${name}` : name)
    nextPax = {}
    nextLongName = undefined
    const path = normalize(rawPath)
    if (!path) continue

    const type: TarEntry['type'] = typeflag === '0' || typeflag === '\0' || typeflag === '7' ? 'file' : typeflag === '5' ? 'directory' : 'other'
    if (options.filter && !options.filter(path)) continue

    if (type === 'file') {
      if (size > maxFileBytes) throw new TarError(`"${path}" is larger than ${Math.round(maxFileBytes / 1024)} KB.`)
      total += size
      if (total > maxTotalBytes) throw new TarError('The archive is too large.')
    }
    // Copy, so the (possibly large) archive buffer can be garbage collected.
    entries.push({ path, type, data: type === 'file' ? data.slice() : new Uint8Array(0) })
  }

  return { entries, comment }
}

/** "owner-repo-1a2b3c4/skills/x/SKILL.md" -> "skills/x/SKILL.md" (GitHub archives have one top folder). */
export const stripArchiveRoot = (path: string) => {
  const slash = path.indexOf('/')
  return slash === -1 ? '' : path.slice(slash + 1)
}
