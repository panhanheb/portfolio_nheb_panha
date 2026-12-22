#!/usr/bin/env node
// Copy the site's data from Supabase to Cloudflare, once: tables into D1 ("panha") and the
// "media" storage bucket into Workers KV (binding MEDIA). Image links in the data are rewritten
// to <site>/media/<key>, which the Worker serves (server/routes/media/[...key].get.ts).
//
//   npm run db:import -- --local      into the dev server's local D1 and KV (try this first)
//   npm run db:import -- --remote     into production
//
//   --dry-run      download and write the files in .wrangler/import/, change nothing
//   --fresh        empty the content tables first (not admin_users, users or sessions)
//   --skip-media   leave the images alone
//   --public-only  run with the anon key: public tables and published rows only
//
// Reads from .env or the environment:
//   SUPABASE_URL               (or NUXT_PUBLIC_SUPABASE_URL)
//   SUPABASE_SERVICE_ROLE_KEY  (or NUXT_SUPABASE_SERVICE_ROLE_KEY) for every table and the accounts
//   SUPABASE_ANON_KEY          (or NUXT_PUBLIC_SUPABASE_ANON_KEY) with --public-only
//   SITE_URL                   (or NUXT_PUBLIC_SITE_URL) default https://nhebpanha.cyou
//
// Rows that are already in D1 are kept (ON CONFLICT DO NOTHING), so running it again is safe.
// Admin passwords are not copied: set one with npm run admin:password.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DATABASE, MEDIA_BINDING, ROOT, sqlLiteral, target, wrangler } from './d1.mjs'

/** Tables in foreign-key order (parents first). users comes from Supabase Auth. */
export const IMPORT_TABLES = [
  'admin_users',
  'users',
  'site_content',
  'projects',
  'blog_posts',
  'experiences',
  'research',
  'contact_submissions',
  'chat_logs',
  'chat_replies',
  'skill_categories',
  'skills',
  'skill_versions',
  'skill_tags',
  'skill_downloads',
  'skill_curation',
  'skill_installs',
  'skill_favorites',
  'user_installed_skills',
  'doc_topics',
  'doc_pages',
]

/** --fresh empties these (accounts and sign-ins made after the move are kept). */
const KEEP_ON_FRESH = new Set(['admin_users', 'users'])

/** D1 rejects statements over 100 KB; longer values are written in pieces. */
const STATEMENT_LIMIT = 90_000
const CHUNK_BYTES = 40_000
const PENDING = '~~import-pending~~'

/* --------------------------------- Schema --------------------------------- */

/** Column names and primary key of each table in migrations/*.sql. */
export const readSchema = (sql) => {
  const tables = {}
  for (const [, name, body] of sql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\n\);/g)) {
    const columns = []
    let primaryKey = []
    for (const raw of body.split('\n')) {
      const line = raw.trim()
      if (!line || line.startsWith('--')) continue
      const tablePk = line.match(/^PRIMARY KEY \(([^)]+)\)/)
      if (tablePk) {
        primaryKey = tablePk[1].split(',').map(s => s.trim())
        continue
      }
      if (/^(UNIQUE|CHECK|FOREIGN|CONSTRAINT)\b/.test(line)) continue
      const col = line.match(/^(\w+)\s+(TEXT|INTEGER|REAL|BLOB|NUMERIC)\b/i)
      if (!col) continue
      columns.push(col[1])
      if (/\bPRIMARY KEY\b/i.test(line)) primaryKey = [col[1]]
    }
    tables[name] = { columns, primaryKey }
  }
  return tables
}

const loadSchema = () => {
  const dir = join(ROOT, 'migrations')
  const sql = readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(join(dir, f), 'utf8')).join('\n')
  return readSchema(sql.replace(/\r\n/g, '\n'))
}

/* ------------------------------ Value mapping ----------------------------- */

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?$/

/** Postgres timestamps as ISO strings in UTC, the format the Worker writes (2026-12-22T08:00:00.000Z). */
export const toIso = (text) => {
  if (!TIMESTAMP.test(text)) return null
  const withZone = /(Z|[+-]\d{2}(:?\d{2})?)$/.test(text) ? text : `${text}Z`
  const date = new Date(withZone.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** A storage path as a key the Worker accepts (server/utils/media.ts isMediaKey). */
export const mediaKeyFor = (path) => {
  const key = path
    .toLowerCase()
    .split('/')
    .map(seg => seg.replace(/[^a-z0-9._-]+/g, '-').replace(/^[.-]+/, '').replace(/-+/g, '-'))
    .filter(seg => seg && seg !== '.' && seg !== '..')
    .join('/')
  return key.slice(0, 300) || 'file'
}

/** Rewrites Supabase "media" bucket links to <site>/media/<key>. */
export const linkRewriter = (supabaseUrl, siteUrl, keys = new Map()) => {
  const base = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/media/`
  const pattern = new RegExp(`${base.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^\\s"'()<>\\\\?#]+)`, 'g')
  const site = siteUrl.replace(/\/+$/, '')
  return text => text.replace(pattern, (_, path) => {
    let decoded = path
    try { decoded = decodeURIComponent(path) } catch {}
    return `${site}/media/${keys.get(decoded) ?? mediaKeyFor(decoded)}`
  })
}

/** One cell for D1: booleans 1 / 0, objects JSON text, *_at timestamps ISO, image links rewritten. */
export const cellFor = (value, rewrite = t => t, column = '') => {
  if (value === null || value === undefined) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'number') return value
  if (typeof value === 'string') return (column.endsWith('_at') && toIso(value)) || rewrite(value)
  return rewrite(JSON.stringify(value))
}

/** A Supabase Auth user as a row of users (same id, so favorites and installs keep their owner). */
export const userRow = (u) => {
  const github = (u.identities ?? []).find(i => i.provider === 'github')
  const data = github?.identity_data ?? {}
  const meta = u.user_metadata ?? {}
  const str = v => (typeof v === 'string' && v.trim() ? v.trim() : null)
  const login = str(data.user_name) ?? str(meta.user_name) ?? str(data.preferred_username)
  const email = str(u.email)?.toLowerCase() ?? null
  const avatar = str(data.avatar_url) ?? str(meta.avatar_url)
  const githubId = Number(github?.provider_id ?? data.provider_id ?? data.sub ?? github?.id)
  return {
    id: u.id,
    github_id: github && Number.isSafeInteger(githubId) ? githubId : null,
    login,
    name: str(data.full_name) ?? str(meta.full_name) ?? str(data.name) ?? str(meta.name) ?? login ?? email?.split('@')[0] ?? '',
    email,
    emails: JSON.stringify(email && u.email_confirmed_at ? [email] : []),
    avatar_url: avatar && /^https:\/\//.test(avatar) ? avatar : null,
    created_at: (u.created_at && toIso(u.created_at)) || new Date().toISOString(),
    updated_at: ((u.updated_at || u.created_at) && toIso(u.updated_at || u.created_at)) || new Date().toISOString(),
  }
}

/* ----------------------------------- SQL ---------------------------------- */

const bytes = text => Buffer.byteLength(text, 'utf8')

/** Split text into pieces whose SQL literal stays under maxBytes (never inside a character). */
const chunks = (text, maxBytes) => {
  const out = []
  let piece = ''
  let size = 0
  for (const ch of text) {
    const n = bytes(ch) * (ch === "'" ? 2 : 1)
    if (size + n > maxBytes && piece) {
      out.push(piece)
      piece = ''
      size = 0
    }
    piece += ch
    size += n
  }
  if (piece) out.push(piece)
  return out
}

/**
 * INSERT statements for one row. Values too long for one statement are inserted as a marker,
 * then appended in pieces; each step only touches a row that still has the marker, so a row that
 * was already imported is never changed and an interrupted one starts over.
 */
export const insertStatements = (table, row, primaryKey) => {
  const cols = Object.keys(row)
  const values = Object.fromEntries(cols.map(c => [c, row[c]]))
  const insert = () => `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(c => sqlLiteral(values[c])).join(', ')}) ON CONFLICT DO NOTHING;`
  const deferred = []
  let statement = insert()
  while (bytes(statement) > STATEMENT_LIMIT) {
    const longest = cols
      .filter(c => typeof values[c] === 'string' && !deferred.includes(c) && !primaryKey.includes(c))
      .sort((a, b) => bytes(values[b]) - bytes(values[a]))[0]
    if (!longest) throw new Error(`A row of ${table} is too large to import.`)
    deferred.push(longest)
    values[longest] = PENDING
    statement = insert()
  }
  const out = [statement]
  const where = primaryKey.map(c => `${c} = ${sqlLiteral(row[c])}`).join(' AND ')
  for (const col of deferred) {
    const pending = `substr(${col}, 1, ${PENDING.length}) = ${sqlLiteral(PENDING)}`
    out.push(`UPDATE ${table} SET ${col} = ${sqlLiteral(PENDING)} WHERE ${where} AND ${pending};`)
    for (const piece of chunks(String(row[col]), CHUNK_BYTES)) {
      out.push(`UPDATE ${table} SET ${col} = ${col} || ${sqlLiteral(piece)} WHERE ${where} AND ${pending};`)
    }
    out.push(`UPDATE ${table} SET ${col} = substr(${col}, ${PENDING.length + 1}) WHERE ${where} AND ${pending};`)
  }
  return out
}

/* -------------------------------- Supabase -------------------------------- */

const supabaseClient = (url, key) => {
  const headers = { apikey: key, authorization: `Bearer ${key}` }
  const call = async (path, init = {}) => {
    const res = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...init.headers } })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const error = new Error(`${init.method ?? 'GET'} ${path} -> ${res.status} ${body.slice(0, 300)}`)
      error.status = res.status
      error.body = body
      throw error
    }
    return res
  }

  /** Every row of a table (null when Supabase doesn't have it). */
  const rows = async (table, orderBy) => {
    const all = []
    for (let offset = 0; ; offset += 1000) {
      try {
        const res = await call(`/rest/v1/${table}?select=*&order=${orderBy}.asc&limit=1000&offset=${offset}`)
        const page = await res.json()
        all.push(...page)
        if (page.length < 1000) return all
      } catch (e) {
        if (e.status === 404 || /42P01|PGRST205|does not exist|schema cache/.test(e.body ?? '')) return null
        throw e
      }
    }
  }

  const users = async () => {
    const all = []
    for (let page = 1; ; page++) {
      const res = await call(`/auth/v1/admin/users?page=${page}&per_page=500`)
      const list = (await res.json()).users ?? []
      all.push(...list)
      if (list.length < 500) return all
    }
  }

  /** Every file in the "media" bucket: [{ path, contentType }]. */
  const mediaFiles = async (prefix = '') => {
    const files = []
    for (let offset = 0; ; offset += 1000) {
      const res = await call('/storage/v1/object/list/media', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
      })
      const entries = await res.json()
      for (const e of entries) {
        if (e.name === '.emptyFolderPlaceholder') continue
        if (e.id === null) files.push(...await mediaFiles(`${prefix}${e.name}/`))
        else files.push({ path: `${prefix}${e.name}`, contentType: e.metadata?.mimetype ?? null })
      }
      if (entries.length < 1000) return files
    }
  }

  const download = async (path) => {
    const res = await call(`/storage/v1/object/public/media/${path.split('/').map(encodeURIComponent).join('/')}`)
    return { body: Buffer.from(await res.arrayBuffer()), contentType: res.headers.get('content-type') }
  }

  return { rows, users, mediaFiles, download }
}

/* ---------------------------------- Main ---------------------------------- */

const main = async () => {
  const argv = process.argv.slice(2)
  const flags = new Set(argv)
  if (!flags.has('--local') && !flags.has('--remote') && !flags.has('--dry-run')) {
    console.error('Say where to: npm run db:import -- --local   (or --remote for production, --dry-run to only download)')
    process.exit(1)
  }
  try { process.loadEnvFile(join(ROOT, '.env')) } catch {}
  const env = process.env
  const supabaseUrl = (env.SUPABASE_URL || env.NUXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '')
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || env.NUXT_SUPABASE_SERVICE_ROLE_KEY || ''
  const anonKey = env.SUPABASE_ANON_KEY || env.NUXT_PUBLIC_SUPABASE_ANON_KEY || ''
  const siteUrl = env.SITE_URL || env.NUXT_PUBLIC_SITE_URL || 'https://nhebpanha.cyou'
  const publicOnly = flags.has('--public-only')
  if (!/^https:\/\/[\w.-]+$/.test(supabaseUrl)) {
    console.error('Set SUPABASE_URL (https://<project>.supabase.co) in .env.')
    process.exit(1)
  }
  if (!serviceKey && !publicOnly) {
    console.error('Set SUPABASE_SERVICE_ROLE_KEY in .env (Supabase -> Project Settings -> API keys).\nWithout it only public rows can be read; run with --public-only to copy just those.')
    process.exit(1)
  }

  const where = target(argv)
  const out = join(ROOT, '.wrangler', 'import')
  mkdirSync(out, { recursive: true })
  const schema = loadSchema()
  const supabase = supabaseClient(supabaseUrl, publicOnly ? anonKey : serviceKey)

  // 1. Images: the bucket's files and the key each one gets in KV.
  const keys = new Map()
  const media = []
  if (!flags.has('--skip-media')) {
    const files = await supabase.mediaFiles()
    const used = new Set()
    for (const f of files) {
      let key = mediaKeyFor(f.path)
      for (let n = 2; used.has(key); n++) key = mediaKeyFor(f.path).replace(/(\.[a-z0-9]+)?$/, `-${n}$1`)
      used.add(key)
      keys.set(f.path, key)
      media.push({ ...f, key })
    }
    console.log(`Images: ${media.length} in the "media" bucket.`)
  }
  const rewrite = linkRewriter(supabaseUrl, siteUrl, keys)

  // 2. Rows.
  const data = {}
  const statements = []
  if (flags.has('--fresh')) {
    for (const table of [...IMPORT_TABLES].reverse()) if (!KEEP_ON_FRESH.has(table)) statements.push(`DELETE FROM ${table};`)
  }
  const counts = {}
  let userIds = new Set()
  for (const table of IMPORT_TABLES) {
    const { columns, primaryKey } = schema[table] ?? {}
    if (!columns) throw new Error(`migrations/ has no table ${table}.`)
    let rows
    if (table === 'users') {
      rows = publicOnly ? [] : (await supabase.users()).map(userRow)
      userIds = new Set(rows.map(r => r.id))
    } else {
      rows = await supabase.rows(table, primaryKey[0])
      if (rows === null) {
        console.log(`  ${table}: not in Supabase, skipped`)
        continue
      }
    }
    data[table] = rows
    let written = 0
    for (const source of rows) {
      const row = {}
      for (const col of columns) if (col in source) row[col] = table === 'users' ? source[col] : cellFor(source[col], rewrite, col)
      if (table === 'admin_users') {
        row.email = String(row.email ?? '').toLowerCase()
        delete row.password_hash
      }
      if ('user_id' in row && !userIds.has(row.user_id)) continue // the account no longer exists
      statements.push(...insertStatements(table, row, primaryKey))
      written++
    }
    counts[table] = written
    console.log(`  ${table}: ${written} row${written === 1 ? '' : 's'}`)
  }

  writeFileSync(join(out, 'supabase-data.json'), JSON.stringify({ exportedAt: new Date().toISOString(), supabaseUrl, data }, null, 2))
  const sqlFile = join(out, 'import.sql')
  writeFileSync(sqlFile, `${statements.join('\n')}\n`)
  console.log(`\nWrote ${statements.length} statements to .wrangler/import/import.sql (a copy of the data is in supabase-data.json).`)

  // 3. Image files, in batches that stay well under KV's 100 MB bulk limit.
  const batches = []
  let batch = []
  let size = 0
  for (const m of media) {
    const file = await supabase.download(m.path)
    const value = file.body.toString('base64')
    if (size + value.length > 50_000_000 && batch.length) {
      batches.push(batch)
      batch = []
      size = 0
    }
    batch.push({ key: m.key, value, base64: true, metadata: { contentType: m.contentType || file.contentType || 'application/octet-stream' } })
    size += value.length
  }
  if (batch.length) batches.push(batch)
  const mediaFiles = batches.map((b, i) => {
    const file = join(out, `media-${i + 1}.json`)
    writeFileSync(file, JSON.stringify(b))
    return file
  })

  if (flags.has('--dry-run')) {
    console.log('Dry run: nothing was written to Cloudflare.')
    return
  }

  // 4. Write to Cloudflare.
  console.log(`\nImporting into D1 "${DATABASE}" (${where.slice(2)})…`)
  wrangler(['d1', 'execute', DATABASE, where, '--file', sqlFile, '--yes'])
  for (const file of mediaFiles) {
    console.log(`Uploading images (${file.split(/[\\/]/).pop()})…`)
    wrangler(['kv', 'bulk', 'put', file, '--binding', MEDIA_BINDING, where])
  }

  // 5. Check.
  const query = IMPORT_TABLES.filter(t => t in counts).map(t => `SELECT '${t}' AS t, count(*) AS n FROM ${t}`).join(' UNION ALL ')
  const printed = wrangler(['d1', 'execute', DATABASE, where, '--command', query, '--json'], { quiet: true })
  const result = JSON.parse(printed.slice(printed.indexOf('[')))
  const inD1 = Object.fromEntries((result[0]?.results ?? []).map(r => [r.t, r.n]))
  console.log('\nTable                    Supabase   D1')
  let short = false
  for (const t of Object.keys(counts)) {
    const flag = inD1[t] < counts[t] ? '  <- fewer' : ''
    if (flag) short = true
    console.log(`${t.padEnd(24)} ${String(counts[t]).padStart(8)} ${String(inD1[t] ?? '?').padStart(5)}${flag}`)
  }
  console.log(short
    ? '\nSome tables have fewer rows than Supabase. Check the wrangler output above.'
    : `\nDone. ${media.length} image${media.length === 1 ? '' : 's'} copied. Next: npm run admin:password -- <your email>${where === '--local' ? ' --local' : ''}`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
