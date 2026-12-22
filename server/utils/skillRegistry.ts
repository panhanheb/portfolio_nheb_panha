import type { H3Event } from 'h3'
import type { SkillCategory, SkillChangelogEntry, SkillDetail, SkillFileInfo, SkillSort, SkillSource, SkillSummary } from '#shared/skills'
import { renderMarkdown } from '#shared/markdown'
import { skillFileUrl, skillTreeUrl } from '#shared/registry'
import { SKILL_SLUG_PATTERN, buildSkillFile, parseSkillFile, skillStats, slugify, splitTitle } from '#shared/skillFormat'
import { compareVersions } from '#shared/semver'
import { checkSkillFiles, readSkillFiles, textBytes, type SkillFile } from '#shared/skillFiles'
import { isScriptFile } from '#shared/skillPath'
import { githubSettings, loadRepoSnapshot, onRepoChange } from './github'
import { readGitHubSkills, type GitHubRegistry } from './githubRegistry'

/*
 * The public side of the skills registry: published skills for skill.<domain>, the API, the
 * sitemap and the page titles. Three sources, merged by slug (first one wins):
 *
 *   1. github    the public skills repository (server/utils/github.ts). Installable with
 *                `npx panha-skills add` and `npx skills add`.
 *   2. database  skills written in /admin (the D1 `skills` table), published ones only.
 *   3. bundled   the repo's agent/*.md files (nitro.serverAssets), only when the database
 *                isn't connected or can't be read.
 *
 * On top of that, from the database (migrations/0001_init.sql):
 *   - skill_curation                    /admin's featured / hidden switches for any slug
 *   - skill_installs, skill_favorites   install, weekly install and favorite counts
 * Every source is optional: the site keeps working with whatever is available.
 */

export interface RegistrySkill {
  summary: SkillSummary
  /** false = unlisted: reachable by its link, left out of lists, search and the sitemap. */
  listed: boolean
  /** The Markdown body without its "# title" (what the page shows). */
  body: string
  /** The SKILL.md file (Copy, Download, install). */
  file: string
  /** Lowercased body text, for search. */
  text: string
  license: string | null
  files: SkillFileInfo[]
  /** Text of the extra files of a skill written in /admin (served by /api/skills/<slug>/files/...). */
  extraFiles: SkillFile[]
  changelog: { version: string; date: string | null; body: string }[]
}

export interface Registry {
  /** Every published skill: featured first, then A to Z. */
  skills: RegistrySkill[]
  /** Categories with at least one listed skill, with their counts. */
  categories: SkillCategory[]
  /** The GitHub repository the installable skills come from, when connected. */
  github: GitHubRegistry | null
  /** The skills tables answered (downloads can be counted, curation applies). */
  databaseReady: boolean
}

const GENERAL = { name: 'General', slug: 'general' }
const DEFAULT_AUTHOR = 'Nheb Panha'

interface EntryFields {
  slug: string
  title: string
  description: string
  version: string
  author: string
  category: { name: string; slug: string }
  tags: string[]
  featured: boolean
  coverImage: string | null
  updatedAt: string | null
  publishedAt: string | null
  listed: boolean
  /** Body as stored (may start with its own "# title"). */
  body: string
  file: string
  source: SkillSource
  repoUrl: string | null
  license: string | null
  files: SkillFileInfo[]
  extraFiles?: SkillFile[]
  changelog: RegistrySkill['changelog']
}

const toEntry = (f: EntryFields): RegistrySkill => {
  const { rest } = splitTitle(f.body.replace(/\r\n?/g, '\n'))
  const stats = skillStats(rest)
  return {
    summary: {
      slug: f.slug,
      title: f.title,
      description: f.description,
      category: f.category.name,
      categorySlug: f.category.slug,
      tags: f.tags,
      featured: f.featured,
      version: f.version,
      author: f.author,
      coverImage: f.coverImage,
      updatedAt: f.updatedAt,
      publishedAt: f.publishedAt,
      ...stats,
      source: f.source,
      installable: f.source === 'github',
      repoUrl: f.repoUrl,
      installs: null,
      installsWeek: null,
      favorites: null,
    },
    listed: f.listed,
    body: rest,
    file: f.file,
    text: rest.toLowerCase(),
    license: f.license,
    files: f.files,
    extraFiles: f.extraFiles ?? [],
    changelog: f.changelog,
  }
}

const categoryOf = (name: string | null | undefined) => {
  const slug = name ? slugify(name) : ''
  return slug ? { name: name!.trim(), slug } : GENERAL
}

const onlySkillMd = (file: string): SkillFileInfo[] => [{ path: 'SKILL.md', size: textBytes(file), url: null, script: false }]

/** Where the site serves an extra file of a skill written in /admin. */
export const skillExtraFileUrl = (slug: string, path: string) => `/api/skills/${slug}/files/${path}`

const byFeaturedThenTitle = (a: RegistrySkill, b: RegistrySkill) =>
  Number(b.summary.featured) - Number(a.summary.featured) || a.summary.title.localeCompare(b.summary.title)

/* ----------------------------- agent/*.md files ------------------------------ */

export interface BundledSkill {
  slug: string
  title: string
  description: string
  version: string
  author: string
  category: string
  tags: string[]
  featured: boolean
  /** Body with its "# title". */
  body: string
  /** The file as written (LF line endings). */
  file: string
}

/** The repo's agent/*.md files that are skills (frontmatter `name` = a valid slug). */
export const readBundledSkills = async (): Promise<BundledSkill[]> => {
  const storage = useStorage('assets:agent')
  const keys = (await storage.getKeys()).filter(k => /\.md$/i.test(k))
  const skills: BundledSkill[] = []
  for (const key of keys) {
    const value = await storage.getItemRaw(key)
    const raw = typeof value === 'string' ? value : value ? new TextDecoder().decode(value as Uint8Array) : ''
    const file = raw.replace(/\r\n?/g, '\n')
    const { meta, title, body } = parseSkillFile(file)
    const slug = meta.name ?? ''
    if (!SKILL_SLUG_PATTERN.test(slug)) continue
    skills.push({
      slug,
      title: title ?? slug,
      description: meta.description ?? '',
      version: meta.version ?? '1.0.0',
      author: meta.author ?? DEFAULT_AUTHOR,
      category: meta.category ?? '',
      tags: meta.tags ?? [],
      featured: !!meta.featured,
      body,
      file,
    })
  }
  return skills
}

const fromBundled = async (): Promise<RegistrySkill[]> =>
  (await readBundledSkills()).map(b =>
    toEntry({
      ...b,
      category: categoryOf(b.category),
      coverImage: null,
      updatedAt: null,
      publishedAt: null,
      listed: true,
      source: 'bundled',
      repoUrl: null,
      license: null,
      files: onlySkillMd(b.file),
      changelog: [],
    }),
  )

/* ---------------------------------- GitHub ----------------------------------- */

const fromGitHub = (gh: GitHubRegistry): RegistrySkill[] =>
  gh.skills.map(s =>
    toEntry({
      slug: s.slug,
      title: s.title,
      description: s.description,
      version: s.version,
      author: s.author || DEFAULT_AUTHOR,
      category: categoryOf(s.category),
      tags: s.tags,
      featured: s.featured,
      coverImage: null,
      // The index's last-commit date, else the newest changelog date.
      updatedAt: s.updatedAt ?? (s.changelog[0]?.date ? `${s.changelog[0].date}T00:00:00Z` : null),
      publishedAt: null,
      listed: true,
      body: s.body,
      file: s.file,
      source: 'github',
      repoUrl: skillTreeUrl(gh.repo, gh.branch, s.slug),
      license: s.license,
      files: s.files.map(f => ({ path: f.path, size: f.size, script: f.script, url: skillFileUrl(gh.repo, gh.branch, s.slug, f.path) })),
      changelog: s.changelog,
    }),
  )

/* --------------------------------- Database ---------------------------------- */

interface DatabaseResult {
  /** null = the database can't be used (not connected, or an error). */
  skills: RegistrySkill[] | null
  categories: Map<string, { name: string; description: string; sortOrder: number }>
  curation: Map<string, { featured: boolean | null; hidden: boolean }>
  stats: Map<string, { installs: number; installsWeek: number; favorites: number }>
}

/** Public popularity numbers per slug: totals only, never who or when. */
const PUBLIC_STATS_SQL = `
  SELECT slug, sum(installs) AS installs, sum(installs_week) AS installs_week, sum(favorites) AS favorites FROM (
    SELECT slug, count(*) AS installs, sum(created_at > ?) AS installs_week, 0 AS favorites FROM skill_installs GROUP BY slug
    UNION ALL
    SELECT slug, 0, 0, count(*) FROM skill_favorites GROUP BY slug
  ) GROUP BY slug`

const fromDatabase = async (event: H3Event): Promise<DatabaseResult> => {
  const result: DatabaseResult = { skills: null, categories: new Map(), curation: new Map(), stats: new Map() }
  const db = getDB(event)
  if (!db) return result

  let rows: Record<string, any>[][]
  try {
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
    // One round trip for the four reads.
    rows = (await db.batch([
      sql(db, `SELECT s.*, c.name AS category_name, c.slug AS category_slug
               FROM skills s LEFT JOIN skill_categories c ON c.id = s.category_id
               WHERE s.status = 'published'`),
      sql(db, 'SELECT name, slug, description, sort_order FROM skill_categories'),
      sql(db, 'SELECT slug, featured, hidden FROM skill_curation'),
      sql(db, PUBLIC_STATS_SQL, weekAgo),
    ])).map(r => (r.results ?? []) as Record<string, any>[])
  } catch (e) {
    console.error('[skills] database:', e instanceof Error ? e.message : e)
    return result
  }
  const [skillRows = [], categoryRows = [], curationRows = [], statRows = []] = rows

  for (const c of curationRows) result.curation.set(c.slug, { featured: toBool(c.featured), hidden: !!toBool(c.hidden) })
  for (const s of statRows) {
    result.stats.set(s.slug, { installs: Number(s.installs) || 0, installsWeek: Number(s.installs_week) || 0, favorites: Number(s.favorites) || 0 })
  }
  for (const c of categoryRows) {
    result.categories.set(c.slug, { name: c.name, description: c.description ?? '', sortOrder: c.sort_order ?? 0 })
  }
  result.skills = skillRows.map((row) => {
    const category = row.category_slug ? { name: String(row.category_name), slug: String(row.category_slug) } : GENERAL
    const tags: string[] = jsonArray(row.tags).map(String)
    const file = buildSkillFile({
      slug: row.slug,
      title: row.title,
      description: row.description ?? '',
      version: row.version ?? '1.0.0',
      author: row.author || DEFAULT_AUTHOR,
      category: category === GENERAL ? undefined : category.name,
      tags,
      featured: !!row.featured,
      body: row.content ?? '',
    })
    // Extra files were checked when saved; serve only the ones that still pass.
    const stored = readSkillFiles(parseJson(row.files, []))
    const bad = new Set(checkSkillFiles(stored).map(i => i.path))
    const extraFiles = stored.filter(f => !bad.has(f.path)).sort((a, b) => a.path.localeCompare(b.path))
    return toEntry({
      slug: row.slug,
      title: row.title,
      description: row.description ?? '',
      version: row.version ?? '1.0.0',
      author: row.author || DEFAULT_AUTHOR,
      category,
      tags,
      featured: !!row.featured,
      coverImage: row.cover_image || null,
      updatedAt: row.updated_at ?? null,
      publishedAt: row.published_at ?? null,
      listed: toBool(row.is_public) !== false,
      body: row.content ?? '',
      file,
      source: 'database',
      repoUrl: null,
      license: null,
      files: [
        ...onlySkillMd(file),
        ...extraFiles.map(f => ({ path: f.path, size: textBytes(f.content), url: skillExtraFileUrl(row.slug, f.path), script: isScriptFile(f.path) })),
      ],
      extraFiles,
      changelog: [],
    })
  })
  return result
}

/* ---------------------------------- Merge ------------------------------------ */

const build = async (event: H3Event): Promise<Registry> => {
  const [snapshot, db] = await Promise.all([
    loadRepoSnapshot(event).catch((e) => {
      console.error('[skills] GitHub:', e instanceof Error ? e.message : e)
      return null
    }),
    fromDatabase(event),
  ])
  const github = snapshot ? readGitHubSkills(snapshot) : null

  const bySlug = new Map<string, RegistrySkill>()
  const add = (list: RegistrySkill[]) => {
    for (const s of list) if (!bySlug.has(s.summary.slug)) bySlug.set(s.summary.slug, s)
  }
  if (github) add(fromGitHub(github))
  add(db.skills ?? (await fromBundled()))

  const skills = [...bySlug.values()]
  for (const s of skills) {
    const c = db.curation.get(s.summary.slug)
    if (c?.featured !== null && c?.featured !== undefined) s.summary.featured = c.featured
    if (c?.hidden) s.listed = false
    const stats = db.stats.get(s.summary.slug)
    if (db.stats.size || stats) {
      s.summary.installs = stats?.installs ?? 0
      s.summary.installsWeek = stats?.installsWeek ?? 0
      s.summary.favorites = stats?.favorites ?? 0
    }
    // A category the admin created in the database supplies the display name.
    const known = db.categories.get(s.summary.categorySlug)
    if (known) s.summary.category = known.name
  }
  skills.sort(byFeaturedThenTitle)

  const counts = new Map<string, { name: string; count: number }>()
  for (const s of skills) {
    if (!s.listed) continue
    const c = counts.get(s.summary.categorySlug) ?? { name: s.summary.category, count: 0 }
    c.count++
    counts.set(s.summary.categorySlug, c)
  }
  const categories: SkillCategory[] = [...counts]
    .map(([slug, c]) => ({ slug, name: c.name, description: db.categories.get(slug)?.description ?? '', count: c.count }))
    .sort((a, b) =>
      (db.categories.get(a.slug)?.sortOrder ?? 1e6) - (db.categories.get(b.slug)?.sortOrder ?? 1e6) || a.name.localeCompare(b.name))

  return { skills, categories, github, databaseReady: db.skills !== null }
}

/* ---------------------------------- Cache ------------------------------------ */

// Each server instance keeps the merged registry for a short while; admin changes and new
// GitHub snapshots clear it (other instances catch up within CACHE_MS). Always fresh in dev.
const CACHE_MS = import.meta.dev ? 0 : 30_000
let cached: { at: number; value: Promise<Registry> } | null = null
const rendered = new Map<string, Omit<SkillDetail, 'related' | 'installs' | 'installsWeek' | 'favorites' | 'featured' | 'listed' | 'category'>>()

export const loadRegistry = (event: H3Event): Promise<Registry> => {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value
  const value = build(event)
  cached = { at: Date.now(), value }
  value.catch(() => { if (cached?.value === value) cached = null })
  return value
}

export const invalidateRegistry = () => {
  cached = null
  rendered.clear()
}

onRepoChange(invalidateRegistry)

/** A published skill (listed or unlisted) by slug. */
export const findSkill = async (event: H3Event, slug: string) =>
  (await loadRegistry(event)).skills.find(s => s.summary.slug === slug)

/** Up to `limit` listed skills that share the most with `skill` (category, then tags). */
export const relatedSkills = (skills: RegistrySkill[], skill: RegistrySkill, limit = 3): SkillSummary[] => {
  const tags = new Set(skill.summary.tags.map(t => slugify(t)))
  return skills
    .filter(s => s.listed && s.summary.slug !== skill.summary.slug)
    .map(s => ({
      s,
      score: (s.summary.categorySlug === skill.summary.categorySlug ? 3 : 0) + s.summary.tags.filter(t => tags.has(slugify(t))).length,
    }))
    .sort((a, b) => b.score - a.score || byFeaturedThenTitle(a.s, b.s))
    .slice(0, limit)
    .map(r => r.s.summary)
}

/** The skill page's data: summary, rendered body, table of contents, files, changelog, related. */
export const skillDetail = (skill: RegistrySkill, registry?: Registry): SkillDetail => {
  const s = skill.summary
  const key = `${s.slug}|${s.source}|${s.version}|${s.updatedAt}|${skill.file.length}`
  let base = import.meta.dev ? undefined : rendered.get(key)
  if (!base) {
    const { html, toc } = renderMarkdown(skill.body)
    const changelog: SkillChangelogEntry[] = skill.changelog.map(c => ({ version: c.version, date: c.date, html: renderMarkdown(c.body).html }))
    base = {
      ...s,
      html,
      toc,
      repo: s.source === 'github' ? registry?.github?.repo ?? githubSettings()?.repo ?? null : null,
      license: skill.license,
      files: skill.files,
      changelog,
    }
    rendered.set(key, base)
  }
  return {
    ...base,
    // Fields that curation and stats change between renders.
    featured: s.featured,
    category: s.category,
    installs: s.installs,
    installsWeek: s.installsWeek,
    favorites: s.favorites,
    listed: skill.listed,
    related: registry ? relatedSkills(registry.skills, skill) : [],
  }
}

/* ---------------------------------- Search ----------------------------------- */

export interface SkillQuery {
  q?: string
  /** Category slug. */
  category?: string
  /** Tag slug. */
  tag?: string
  /** Only skills installable with the CLI. */
  installable?: boolean
}

/**
 * Filter by category and tag, then match every word of `q` against the title, tags, category,
 * description, slug and body. Results with a query are sorted by how well they match.
 */
export const searchSkills = (skills: RegistrySkill[], { q = '', category = '', tag = '', installable }: SkillQuery) => {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  const results: { skill: RegistrySkill; score: number }[] = []
  for (const skill of skills) {
    const s = skill.summary
    if (category && s.categorySlug !== category) continue
    if (tag && !s.tags.some(t => slugify(t) === tag)) continue
    if (installable && !s.installable) continue
    let score = 0
    let all = true
    for (const term of terms) {
      const hit =
        (s.title.toLowerCase().includes(term) ? 6 : 0) +
        (s.tags.some(t => t.toLowerCase().includes(term)) ? 5 : 0) +
        (s.category.toLowerCase().includes(term) ? 3 : 0) +
        (s.description.toLowerCase().includes(term) ? 2 : 0) +
        (s.slug.includes(term) ? 2 : 0) +
        (skill.text.includes(term) ? 1 : 0)
      if (!hit) { all = false; break }
      score += hit
    }
    if (all) results.push({ skill, score })
  }
  if (terms.length) results.sort((a, b) => b.score - a.score || byFeaturedThenTitle(a.skill, b.skill))
  return results.map(r => r.skill)
}

/** Re-order a result list: featured (default, keeps search relevance), popular, updated or name. */
export const sortSkills = (skills: RegistrySkill[], sort: SkillSort) => {
  if (sort === 'featured') return skills
  const list = [...skills]
  if (sort === 'name') list.sort((a, b) => a.summary.title.localeCompare(b.summary.title))
  if (sort === 'popular') list.sort((a, b) => (b.summary.installs ?? 0) - (a.summary.installs ?? 0) || byFeaturedThenTitle(a, b))
  if (sort === 'updated') {
    const time = (s: RegistrySkill) => Date.parse(s.summary.updatedAt ?? '') || 0
    list.sort((a, b) => time(b) - time(a) || compareVersions(b.summary.version, a.summary.version) || byFeaturedThenTitle(a, b))
  }
  return list
}

/** Every tag on listed skills, with counts (most used first). */
export const listTags = (skills: RegistrySkill[]) => {
  const tags = new Map<string, { slug: string; name: string; count: number }>()
  for (const s of skills) {
    if (!s.listed) continue
    for (const name of s.summary.tags) {
      const slug = slugify(name)
      if (!slug) continue
      const t = tags.get(slug) ?? { slug, name, count: 0 }
      t.count++
      tags.set(slug, t)
    }
  }
  return [...tags.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/* ------------------------------- Install counts ------------------------------- */

/**
 * Count an install of a published skill: `source` "web" for the site's Download button and
 * install command, "cli" for the panha-skills CLI. Best effort: never fails the request.
 */
export const recordInstall = async (event: H3Event, skill: RegistrySkill, source: 'web' | 'cli', agents: string[] = []) => {
  const db = getDB(event)
  const slug = skill.summary.slug
  if (!db || !SKILL_SLUG_PATTERN.test(slug) || slug.length > 64) return
  const agentIds = [...new Set(agents)].filter(a => /^[a-z0-9-]{1,32}$/.test(a)).slice(0, 10)
  const statements = [sql(db, 'INSERT INTO skill_installs (id, slug, source, agents) VALUES (?, ?, ?, ?)', newId(), slug, source, agentIds)]
  // The admin's per-skill download count for skills written in /admin.
  if (source === 'web' && skill.summary.source === 'database') {
    statements.push(sql(db, `INSERT INTO skill_downloads (id, skill_id) SELECT ?, id FROM skills WHERE slug = ? AND status = 'published'`, newId(), slug))
  }
  try {
    await db.batch(statements)
  } catch (e) {
    console.error('[skills] could not count an install:', e instanceof Error ? e.message : e)
  }
}
