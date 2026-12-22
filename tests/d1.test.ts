import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { parseJson, toBool } from '../server/utils/db'
import { hashPassword as workerHash, verifyPassword } from '../server/utils/auth'
import { isMediaKey } from '../server/utils/media'
import { ADMIN_TABLES, adminColumns, adminFilters, adminOrder, adminRowIn, adminRowOut } from '../server/utils/adminTables'
// @ts-ignore: plain Node scripts
import { adminPasswordSql, hashPassword as scriptHash, isAdminEmail } from '../scripts/admin-password.mjs'
// @ts-ignore: plain Node scripts
import { IMPORT_TABLES, cellFor, insertStatements, linkRewriter, mediaKeyFor, readSchema, toIso, userRow } from '../scripts/supabase-to-cloudflare.mjs'

const root = join(__dirname, '..')
const migrations = readdirSync(join(root, 'migrations')).filter(f => f.endsWith('.sql')).sort()
  .map(f => readFileSync(join(root, 'migrations', f), 'utf8')).join('\n').replace(/\r\n/g, '\n')
const schema = readSchema(migrations) as Record<string, { columns: string[]; primaryKey: string[] }>

beforeAll(() => {
  // Nitro auto-imports these on the server.
  vi.stubGlobal('parseJson', parseJson)
  vi.stubGlobal('toBool', toBool)
  vi.stubGlobal('createError', (e: { statusCode: number; message: string }) => Object.assign(new Error(e.message), e))
})

describe('D1 schema', () => {
  it('has every table and column the admin API can touch', () => {
    for (const [name, table] of Object.entries(ADMIN_TABLES)) {
      expect(schema[name], `migrations/ has no table ${name}`).toBeDefined()
      for (const col of Object.keys(table.columns)) expect(schema[name]!.columns, `${name}.${col}`).toContain(col)
    }
  })

  it('has every table the server code queries', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(join(dir, e.name))
        else if (e.name.endsWith('.ts')) files.push(join(dir, e.name))
      }
    }
    walk(join(root, 'server'))
    const used = new Set<string>()
    for (const file of files) {
      const code = readFileSync(file, 'utf8')
      for (const [, table] of code.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+([a-z_]+)\b/g)) used.add(table!)
    }
    used.delete('excluded') // ON CONFLICT ... DO UPDATE SET x = excluded.x
    for (const table of used) expect(Object.keys(schema), `server code uses ${table}`).toContain(table)
    expect(used.size).toBeGreaterThan(10)
  })

  it('reads composite primary keys', () => {
    expect(schema.skill_favorites!.primaryKey).toEqual(['user_id', 'slug'])
    expect(schema.user_installed_skills!.primaryKey).toEqual(['user_id', 'slug', 'agent', 'scope'])
    expect(schema.site_content!.primaryKey).toEqual(['key'])
    expect(schema.projects!.primaryKey).toEqual(['id'])
  })

  it('imports every table except sessions, parents first', () => {
    expect([...IMPORT_TABLES].sort()).toEqual(Object.keys(schema).filter(t => t !== 'sessions').sort())
    const at = (t: string) => IMPORT_TABLES.indexOf(t)
    expect(at('users')).toBeLessThan(at('skill_favorites'))
    expect(at('skill_categories')).toBeLessThan(at('skills'))
    expect(at('skills')).toBeLessThan(at('skill_versions'))
    expect(at('doc_topics')).toBeLessThan(at('doc_pages'))
  })
})

describe('admin passwords', () => {
  it('accepts a hash made by scripts/admin-password.mjs (Node) in the Worker (Web Crypto)', async () => {
    const hash = scriptHash('correct horse battery', 1000)
    expect(hash).toMatch(/^pbkdf2-sha256\$1000\$[\w-]{22}\$[\w-]{43}$/)
    expect(await verifyPassword('correct horse battery', hash)).toBe(true)
    expect(await verifyPassword('correct horse battery!', hash)).toBe(false)
  })

  it('verifies its own hashes and rejects malformed ones', async () => {
    const hash = await workerHash('another password', 1000)
    expect(await verifyPassword('another password', hash)).toBe(true)
    expect(await verifyPassword('another password', null)).toBe(false)
    expect(await verifyPassword('another password', 'plain-text')).toBe(false)
    // More iterations than Workers allow is refused instead of failing at sign-in.
    expect(await verifyPassword('x', scriptHash('x', 200_000))).toBe(false)
  })

  it('uses the Workers maximum by default', () => {
    expect(scriptHash('x').split('$')[1]).toBe('100000')
  })

  it('writes safe SQL for the admin row', () => {
    expect(isAdminEmail('me@example.com')).toBe(true)
    expect(isAdminEmail("me'@example.com")).toBe(false)
    expect(isAdminEmail('not an email')).toBe(false)
    const sql = adminPasswordSql('me@example.com', 'pbkdf2-sha256$1$a$b')
    expect(sql).toContain("VALUES ('me@example.com', 'pbkdf2-sha256$1$a$b')")
    expect(sql).toContain("DELETE FROM sessions WHERE admin_email = 'me@example.com';")
  })
})

describe('admin table rows', () => {
  const projects = ADMIN_TABLES.projects!

  it('converts JSON and flags both ways and drops server columns', () => {
    const row = adminRowIn(projects, { id: 'x', title: 'App', featured: true, tags: ['a', 'b'], created_at: 'now', nope: 1 })
    expect(row).toEqual({ title: 'App', featured: true, tags: ['a', 'b'] })
    expect(adminRowOut(projects, { title: 'App', featured: 0, tags: '["a"]' })).toEqual({ title: 'App', featured: false, tags: ['a'] })
  })

  it('only lets known columns into SQL', () => {
    expect(adminOrder(projects, 'title.asc,created_at.desc')).toBe('ORDER BY title ASC, created_at DESC')
    expect(adminColumns(projects, 'id,title')).toBe('id, title')
    expect(adminFilters(projects, 'status:live')).toEqual({ where: 'WHERE status = ?', values: ['live'] })
    expect(() => adminOrder(projects, 'title;drop table x.asc')).toThrow(/Unknown column/)
    expect(() => adminColumns(projects, '*')).toThrow(/Unknown column/)
    expect(() => adminFilters(projects, 'password:x')).toThrow(/Unknown column/)
  })
})

describe('Supabase import', () => {
  it('normalizes timestamps to the format the Worker writes', () => {
    expect(toIso('2025-07-01T12:30:00.123456+00:00')).toBe('2025-07-01T12:30:00.123Z')
    expect(toIso('2025-07-01 12:30:00+07')).toBe('2025-07-01T05:30:00.000Z')
    expect(toIso('2025-07-01T12:30:00')).toBe('2025-07-01T12:30:00.000Z')
    expect(toIso('Jul 2025')).toBeNull()
  })

  it('converts cells for D1', () => {
    expect(cellFor(true)).toBe(1)
    expect(cellFor(false)).toBe(0)
    expect(cellFor(['a'])).toBe('["a"]')
    expect(cellFor(null)).toBeNull()
    expect(cellFor('2025-07-01T12:30:00+00:00', undefined, 'created_at')).toBe('2025-07-01T12:30:00.000Z')
    // Only *_at columns are treated as times; "Jul 2025" stays as written.
    expect(cellFor('2025-07-01T12:30:00+00:00', undefined, 'message')).toBe('2025-07-01T12:30:00+00:00')
    expect(cellFor('Jul 2025', undefined, 'published_at')).toBe('Jul 2025')
  })

  it('rewrites image links to /media keys the Worker accepts', () => {
    const rewrite = linkRewriter('https://abc.supabase.co', 'https://nhebpanha.cyou', new Map([['blog/1-Cover Photo.PNG', 'blog/1-cover-photo.png']]))
    const json = JSON.stringify({ img: 'https://abc.supabase.co/storage/v1/object/public/media/blog/1-Cover%20Photo.PNG', other: 'https://abc.supabase.co/storage/v1/object/public/media/profile/me.jpg?x=1' })
    expect(JSON.parse(rewrite(json))).toEqual({ img: 'https://nhebpanha.cyou/media/blog/1-cover-photo.png', other: 'https://nhebpanha.cyou/media/profile/me.jpg?x=1' })
    for (const path of ['blog/1-Cover Photo.PNG', '../x/.hidden', 'a//b', 'Ünïcode/файл.webp']) expect(isMediaKey(mediaKeyFor(path)), path).toBe(true)
  })

  it('keeps GitHub accounts linked to the same user id', () => {
    const row = userRow({
      id: 'u1',
      email: 'Dev@Example.com',
      email_confirmed_at: '2025-01-01T00:00:00Z',
      created_at: '2025-01-01T00:00:00Z',
      identities: [{ provider: 'github', provider_id: '12345', identity_data: { user_name: 'dev', full_name: 'Dev One', avatar_url: 'https://avatars.githubusercontent.com/u/12345' } }],
    })
    expect(row).toMatchObject({ id: 'u1', github_id: 12345, login: 'dev', name: 'Dev One', email: 'dev@example.com', emails: '["dev@example.com"]' })
    expect(userRow({ id: 'u2', email: 'x@y.z', identities: [] })).toMatchObject({ github_id: null, emails: '[]', name: 'x' })
  })

  it('splits values longer than one D1 statement and only fills rows it inserted', () => {
    const body = `${"it's ".repeat(30_000)}ខ្មែរ`
    const statements = insertStatements('doc_pages', { id: 'p1', title: 'T', body }, ['id'])
    expect(statements.length).toBeGreaterThan(3)
    for (const s of statements) expect(Buffer.byteLength(s)).toBeLessThan(100_000)
    expect(statements[0]).toMatch(/^INSERT INTO doc_pages .* ON CONFLICT DO NOTHING;$/)
    for (const s of statements.slice(1)) expect(s).toContain("WHERE id = 'p1' AND substr(body, 1, ")
    // The pieces put back together are the original text.
    const pieces = statements.slice(2, -1).map(s => s.match(/body \|\| '([\s\S]*)' WHERE/)![1]!.replace(/''/g, "'"))
    expect(pieces.join('')).toBe(body)
    expect(insertStatements('projects', { id: 'a', title: "O'Neil" }, ['id'])).toEqual([
      "INSERT INTO projects (id, title) VALUES ('a', 'O''Neil') ON CONFLICT DO NOTHING;",
    ])
  })
})
