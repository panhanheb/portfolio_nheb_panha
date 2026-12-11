#!/usr/bin/env node
/*
 * Build registry/skills.json from skills/<name>/SKILL.md, and validate every skill.
 *
 *   node scripts/build-registry.mjs           rebuild the index (fails on an invalid skill)
 *   node scripts/build-registry.mjs --check   fail if a skill is invalid or the index is stale
 *
 * No dependencies: Node 18+ only. CI runs it on every pull request (--check) and on every
 * push to main (rebuild + commit), see .github/workflows/registry.yml.
 *
 * The rules match the skills site and the panha-skills CLI (Agent Skills specification):
 *   - frontmatter with `name` (= folder name, lowercase letters/digits/single hyphens, 1-64)
 *     and `description` (1-1024 characters); optional `license`, `compatibility` (<= 500),
 *     `metadata` (string values: version, author, category, tags, featured)
 *   - `metadata.version` is a semantic version (1.0.0)
 *   - every file has a safe relative path and an allowed file type
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, lstatSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SKILLS_DIR = join(ROOT, 'skills')
const INDEX_PATH = join(ROOT, 'registry', 'skills.json')
const CHECK = process.argv.includes('--check')

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const LIMITS = { files: 200, fileBytes: 2 * 1024 * 1024, skillBytes: 10 * 1024 * 1024, depth: 6, path: 200, skillMd: 512 * 1024 }
const RESERVED = new Set([
  'categories', 'tags', 'search', 'manage', 'import', 'api', 'admin', 'image', 'images', 'assets', 'fonts', 'favicon',
  'sitemap', 'robots', 'feed', 'rss', 'new', 'edit', 'download', 'dashboard', 'docs', 'about', 'login', 'auth',
  'favorites', 'installed', 'registry', 'stats', 'skills',
])
const ALLOWED_EXT = new Set(`md mdx txt json jsonc yaml yml toml csv tsv xml ini html css scss js mjs cjs ts tsx jsx vue svelte
  dart py rb go rs java kt kts swift c h cc cpp hpp cs php sql sh bash zsh ps1 graphql gql prisma proto gradle cmake lua r
  png jpg jpeg gif webp avif svg ico pdf`.split(/\s+/))
const ALLOWED_NAMES = new Set(['LICENSE', 'NOTICE', 'Makefile', 'Dockerfile', 'CMakeLists.txt'])
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i

/* ------------------------------ Frontmatter ------------------------------ */

const unquote = (v) => {
  v = v.trim()
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) return JSON.parse(v)
  if (v.length >= 2 && v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'")
  return v
}

/** The YAML subset skills use: top-level scalars, `>`/`|` blocks, and one level of `metadata:`. */
const parseFrontmatter = (text, problems) => {
  const m = text.replace(/\r\n?/g, '\n').match(/^﻿?---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/)
  if (!m) return null
  const lines = m[1].split('\n')
  const data = {}
  let i = 0
  const readBlock = (style, indent) => {
    const parts = []
    let blockIndent = -1
    while (i < lines.length && (!lines[i].trim() || lines[i].match(/^ */)[0].length > indent)) {
      const raw = lines[i]
      if (raw.trim() && blockIndent < 0) blockIndent = raw.match(/^ */)[0].length
      parts.push(raw.trim() ? raw.slice(blockIndent) : '')
      i++
    }
    while (parts.length && !parts[parts.length - 1]) parts.pop()
    return style.startsWith('|') ? parts.join('\n') : parts.join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1 ')
  }
  const parseLevel = (target, indent) => {
    while (i < lines.length) {
      const raw = lines[i]
      if (!raw.trim() || raw.trim().startsWith('#')) { i++; continue }
      if (/^ *\t/.test(raw)) { problems.push('tabs used for indentation'); i++; continue }
      const ind = raw.match(/^ */)[0].length
      if (ind < indent) return
      if (ind > indent) { problems.push(`unexpected indentation: "${raw.trim().slice(0, 40)}"`); i++; continue }
      const kv = raw.trim().match(/^([A-Za-z0-9_-]+)\s*:(?:\s+(.*))?$/)
      i++
      if (!kv) { problems.push(`not a "key: value" line: "${raw.trim().slice(0, 40)}"`); continue }
      const [, key, rest = ''] = kv
      if (key in target) problems.push(`"${key}" appears twice`)
      const value = rest.replace(/\s+#.*$/, '').trim()
      if (/^[|>][+-]?$/.test(value)) target[key] = readBlock(value, ind)
      else if (value) {
        try { target[key] = unquote(value) } catch { problems.push(`bad quoted value for "${key}"`) }
      } else if (indent === 0 && key === 'metadata') {
        target[key] = {}
        parseLevel(target[key], ind + 2)
      } else target[key] = ''
    }
  }
  parseLevel(data, 0)
  return { data, body: text.replace(/\r\n?/g, '\n').slice(m[0].length) }
}

const firstHeading = (body) => {
  let fence = false
  for (const line of body.split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence
    else if (!fence && /^#\s+\S/.test(line)) return line.replace(/^#\s+/, '').replace(/\s+#+\s*$/, '').replace(/[`*]/g, '').trim()
  }
  return undefined
}

/* -------------------------------- Files ---------------------------------- */

const unsafePath = (p) => {
  if (p.length > LIMITS.path) return 'path too long'
  const segs = p.split('/')
  if (segs.length > LIMITS.depth) return 'nested too deep'
  for (const s of segs) {
    if (!s || s === '.' || s === '..') return 'bad segment'
    if (s.startsWith('.')) return 'hidden file'
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(s)) return `unsupported characters in "${s}"`
    if (WINDOWS_DEVICE.test(s) || /[. ]$/.test(s)) return `"${s}" is not a portable name`
  }
  const name = segs[segs.length - 1]
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : ''
  if (!ALLOWED_NAMES.has(name) && !ALLOWED_EXT.has(ext)) return `file type not allowed (${ext ? `.${ext}` : 'no extension'})`
  return null
}

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry)
    const st = lstatSync(full)
    if (st.isSymbolicLink()) out.push({ full, symlink: true })
    else if (st.isDirectory()) walk(full, out)
    else out.push({ full, size: st.size })
  }
  return out
}

const lastCommitDate = (folder) => {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', folder], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return out || null
  } catch {
    return null
  }
}

/* -------------------------------- Build ---------------------------------- */

const readIndex = () => {
  try { return JSON.parse(readFileSync(INDEX_PATH, 'utf8')) } catch { return null }
}

const errors = []
const warnings = []
const previous = readIndex()
const previousDates = new Map((previous?.skills ?? []).map(s => [s.name, s.updatedAt ?? null]))
const skills = []

const folders = existsSync(SKILLS_DIR) ? readdirSync(SKILLS_DIR).filter(f => lstatSync(join(SKILLS_DIR, f)).isDirectory()).sort() : []
for (const folder of folders) {
  const where = `skills/${folder}`
  const fail = (msg) => errors.push(`${where}: ${msg}`)
  const skillMd = join(SKILLS_DIR, folder, 'SKILL.md')
  if (!existsSync(skillMd)) { fail('missing SKILL.md'); continue }

  const text = readFileSync(skillMd, 'utf8')
  if (Buffer.byteLength(text) > LIMITS.skillMd) fail('SKILL.md is larger than 512 KB')
  const problems = []
  const fm = parseFrontmatter(text, problems)
  if (!fm) { fail('SKILL.md must start with YAML frontmatter between "---" lines'); continue }
  for (const p of problems) fail(`frontmatter: ${p}`)

  const { data, body } = fm
  const meta = typeof data.metadata === 'object' && data.metadata ? data.metadata : {}
  for (const [k, v] of Object.entries(meta)) if (typeof v !== 'string') fail(`metadata.${k} must be a string`)

  const name = String(data.name ?? '')
  if (!name) fail('frontmatter needs a `name`')
  else if (name.length > 64 || !NAME.test(name)) fail('`name` must be 1-64 lowercase letters, digits and single hyphens')
  else if (name !== folder) fail(`\`name\` ("${name}") must match the folder name`)
  else if (RESERVED.has(name)) fail(`\`name\` "${name}" is reserved by the skills site`)

  const description = String(data.description ?? '').trim()
  if (!description) fail('frontmatter needs a `description`')
  else if (description.length > 1024) fail('`description` is longer than 1024 characters')
  else if (description.length < 50) warnings.push(`${where}: the description is short; say what the skill does and when to use it`)

  if (data.compatibility && String(data.compatibility).length > 500) fail('`compatibility` is longer than 500 characters')
  const version = meta.version ?? '1.0.0'
  if (!SEMVER.test(version)) fail(`metadata.version "${version}" is not a version like 1.0.0`)
  if (!meta.version) warnings.push(`${where}: no metadata.version (shown as 1.0.0)`)
  if (!body.trim()) fail('SKILL.md has no instructions below the frontmatter')
  if (body.split('\n').length > 500) warnings.push(`${where}: SKILL.md is over 500 lines; move detail into references/`)

  const files = []
  let total = 0
  for (const f of walk(join(SKILLS_DIR, folder))) {
    const rel = relative(join(SKILLS_DIR, folder), f.full).split(sep).join('/')
    if (f.symlink) { fail(`${rel} is a symbolic link (not allowed)`); continue }
    const bad = unsafePath(rel)
    if (bad) { fail(`${rel}: ${bad}`); continue }
    if (f.size > LIMITS.fileBytes) { fail(`${rel} is larger than 2 MB`); continue }
    total += f.size
    const bytes = readFileSync(f.full)
    files.push({ path: rel, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  if (files.length > LIMITS.files) fail(`more than ${LIMITS.files} files`)
  if (total > LIMITS.skillBytes) fail('the skill folder is larger than 10 MB')

  const tags = String(meta.tags ?? '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 20)
  skills.push({
    name: folder,
    path: where,
    title: firstHeading(body) ?? folder,
    description,
    version,
    ...(meta.author ? { author: meta.author } : {}),
    ...(meta.category ? { category: meta.category } : {}),
    tags,
    ...(data.license ? { license: String(data.license) } : {}),
    ...(String(meta.featured).toLowerCase() === 'true' ? { featured: true } : {}),
    updatedAt: lastCommitDate(where) ?? previousDates.get(folder) ?? null,
    files,
  })
}

for (const w of warnings) console.warn(`warning  ${w}`)
if (errors.length) {
  for (const e of errors) console.error(`error    ${e}`)
  console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} found. Fix them and run again.`)
  process.exit(1)
}

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const index = {
  $schema: './schema.json',
  schemaVersion: 1,
  repository: pkg.registry?.repository ?? '',
  generatedAt: new Date().toISOString(),
  skills,
}

if (CHECK) {
  // Dates come from git history and the build time, so they don't count as "stale".
  const comparable = (ix) => JSON.stringify({ ...ix, generatedAt: '', skills: (ix?.skills ?? []).map(s => ({ ...s, updatedAt: null })) })
  if (!previous || comparable(previous) !== comparable(index)) {
    console.error('registry/skills.json is out of date. Run `npm run build` and commit the result.')
    process.exit(1)
  }
  console.log(`OK: ${skills.length} skill${skills.length === 1 ? '' : 's'} valid, index up to date.`)
} else {
  mkdirSync(dirname(INDEX_PATH), { recursive: true })
  writeFileSync(INDEX_PATH, `${JSON.stringify(index, null, 2)}\n`)
  console.log(`Wrote registry/skills.json: ${skills.length} skill${skills.length === 1 ? '' : 's'}.`)
}
