import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

/*
 * Builds tar archives for tests, shaped like GitHub's codeload archives: a pax global header
 * with the commit id, then "<repo>-<ref>/..." entries. Entries can be unsafe on purpose.
 */

export interface TarInput {
  path: string
  data?: string | Uint8Array
  /** '0' file (default), '5' directory, '2' symlink, '1' hard link */
  type?: '0' | '5' | '2' | '1'
  linkname?: string
}

const enc = new TextEncoder()

const header = (name: string, size: number, type: string, linkname = '') => {
  const h = new Uint8Array(512)
  const put = (offset: number, length: number, value: string) => h.set(enc.encode(value).slice(0, length), offset)
  const octal = (offset: number, length: number, n: number) => put(offset, length, n.toString(8).padStart(length - 1, '0') + '\0')
  let prefix = ''
  let short = name
  if (enc.encode(name).length > 100) {
    const cut = name.lastIndexOf('/', name.length - 2)
    prefix = name.slice(0, cut)
    short = name.slice(cut + 1)
  }
  put(0, 100, short)
  octal(100, 8, 0o644)
  octal(108, 8, 0)
  octal(116, 8, 0)
  octal(124, 12, size)
  octal(136, 12, 0)
  put(148, 8, '        ')
  put(156, 1, type)
  put(157, 100, linkname)
  put(257, 6, 'ustar\0')
  put(263, 2, '00')
  put(345, 155, prefix)
  const sum = h.reduce((a, b) => a + b, 0)
  put(148, 8, sum.toString(8).padStart(6, '0') + '\0 ')
  return h
}

const pad = (data: Uint8Array) => {
  const out = new Uint8Array(Math.ceil(data.length / 512) * 512)
  out.set(data)
  return out
}

const paxRecord = (key: string, value: string) => {
  const body = ` ${key}=${value}\n`
  let len = body.length + 1
  while (`${len}${body}`.length !== len) len = `${len}${body}`.length
  return `${len}${body}`
}

export const makeTar = (entries: TarInput[], commit?: string): Uint8Array => {
  const blocks: Uint8Array[] = []
  if (commit) {
    const pax = enc.encode(paxRecord('comment', commit))
    blocks.push(header('pax_global_header', pax.length, 'g'), pad(pax))
  }
  for (const e of entries) {
    const type = e.type ?? '0'
    const data = type === '0' ? (typeof e.data === 'string' ? enc.encode(e.data) : (e.data ?? new Uint8Array())) : new Uint8Array()
    blocks.push(header(e.path, data.length, type, e.linkname))
    if (data.length) blocks.push(pad(data))
  }
  blocks.push(new Uint8Array(1024))
  const total = blocks.reduce((n, b) => n + b.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const b of blocks) { out.set(b, offset); offset += b.length }
  return out
}

export const makeTarGz = (entries: TarInput[], commit?: string) => new Uint8Array(gzipSync(makeTar(entries, commit)))

/** Every file under `folder` as tar entries under `root/` (forward slashes). */
export const folderEntries = (folder: string, root: string): TarInput[] => {
  const out: TarInput[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      const rel = relative(folder, full).split(sep).join('/')
      if (statSync(full).isDirectory()) {
        if (name === 'node_modules' || name === '.git') continue
        out.push({ path: `${root}/${rel}/`, type: '5' })
        walk(full)
      } else {
        out.push({ path: `${root}/${rel}`, data: new Uint8Array(readFileSync(full)) })
      }
    }
  }
  walk(folder)
  return out
}
