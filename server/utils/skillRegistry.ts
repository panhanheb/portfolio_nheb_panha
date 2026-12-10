import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import type { SkillCategory, SkillDetail, SkillSummary } from '#shared/skills'
import { renderMarkdown } from '#shared/markdown'
import { SKILL_SLUG_PATTERN, buildSkillFile, parseSkillFile, skillStats, slugify, splitTitle } from '#shared/skillFormat'

/*
 * The public side of the skills registry (registry.md): published skills for skill.<domain>,
 * the API, the sitemap and the page titles.
 *
 * Source: the Supabase `skills` tables (supabase_schema.sql, section 10), read with the public
 * anon key, so row level security only ever returns published skills. When Supabase isn't
 * configured, or those tables don't exist yet, the repo's agent/*.md files are served instead
 * (bundled with the server: nitro.serverAssets in nuxt.config.ts).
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
}

export interface Registry {
  source: 'database' | 'files'
  /** Every published skill: featured first, then A to Z. */
  skills: RegistrySkill[]
  /** Categories with at least one listed skill, with their counts. */
  categories: SkillCategory[]
}

const GENERAL = { name: 'General', slug: 'general' }
const DEFAULT_AUTHOR = 'Nheb Panha'

/** The project's Supabase URL and anon key, or null when it isn't connected. */
export const supabaseSettings = (event: H3Event) => {
  const config = useRuntimeConfig(event)
  const url = config.public.supabaseUrl as string
  const anonKey = config.public.supabaseAnonKey as string
  return url?.startsWith('http') && anonKey ? { url, anonKey } : null
}

/** True when a Supabase error means the skills tables (or functions) haven't been created yet. */
export const isMissingTable = (error: { code?: string; message?: string } | null | undefined) =>
  !!error &&
  (['PGRST202', 'PGRST205', '42P01', '42883'].includes(error.code ?? '') ||
    /does not exist|could not find the (table|function)/i.test(error.message ?? ''))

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
    },
    listed: f.listed,
    body: rest,
    file: f.file,
    text: rest.toLowerCase(),
  }
}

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

const fromFiles = async (): Promise<Registry> => {
  const skills = (await readBundledSkills())
    .map(b =>
      toEntry({
        ...b,
        category: b.category ? { name: b.category, slug: slugify(b.category) || GENERAL.slug } : GENERAL,
        coverImage: null,
        updatedAt: null,
        publishedAt: null,
        listed: true,
      }),
    )
    .sort(byFeaturedThenTitle)
  const categories = new Map<string, SkillCategory>()
  for (const s of skills) {
    const c = categories.get(s.summary.categorySlug) ?? { slug: s.summary.categorySlug, name: s.summary.category, description: '', count: 0 }
    c.count++
    categories.set(c.slug, c)
  }
  return { source: 'files', skills, categories: [...categories.values()].sort((a, b) => a.name.localeCompare(b.name)) }
}

/* --------------------------------- Supabase ---------------------------------- */

const fromDatabase = async (event: H3Event): Promise<Registry> => {
  const settings = supabaseSettings(event)
  if (!settings) return fromFiles()
  const client = createClient(settings.url, settings.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })

  const [skillsRes, categoriesRes] = await Promise.all([
    client
      .from('skills')
      .select('title, slug, description, content, version, tags, cover_image, is_public, featured, author, updated_at, published_at, category:skill_categories(name, slug)')
      .eq('status', 'published'),
    client.from('skill_categories').select('name, slug, description, sort_order').order('sort_order').order('name'),
  ])
  if (isMissingTable(skillsRes.error) || isMissingTable(categoriesRes.error)) return fromFiles()
  const error = skillsRes.error ?? categoriesRes.error
  if (error) {
    console.error('[skills] Supabase:', error.message)
    throw createError({ statusCode: 503, statusMessage: 'Skills are unavailable', message: 'The skills could not be loaded. Try again in a moment.' })
  }

  const skills = (skillsRes.data ?? [])
    .map((row: any) => {
      const category = row.category?.slug ? { name: row.category.name, slug: row.category.slug } : GENERAL
      const tags: string[] = Array.isArray(row.tags) ? row.tags.map(String) : []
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
        listed: row.is_public !== false,
        body: row.content ?? '',
        file: buildSkillFile({
          slug: row.slug,
          title: row.title,
          description: row.description ?? '',
          version: row.version ?? '1.0.0',
          author: row.author || DEFAULT_AUTHOR,
          category: category === GENERAL ? undefined : category.name,
          tags,
          featured: !!row.featured,
          body: row.content ?? '',
        }),
      })
    })
    .sort(byFeaturedThenTitle)

  const counts = new Map<string, number>()
  for (const s of skills) if (s.listed) counts.set(s.summary.categorySlug, (counts.get(s.summary.categorySlug) ?? 0) + 1)
  const categories: SkillCategory[] = (categoriesRes.data ?? [])
    .map((c: any) => ({ slug: c.slug, name: c.name, description: c.description ?? '', count: counts.get(c.slug) ?? 0 }))
  if (counts.has(GENERAL.slug) && !categories.some(c => c.slug === GENERAL.slug)) {
    categories.push({ ...GENERAL, description: '', count: counts.get(GENERAL.slug)! })
  }
  return { source: 'database', skills, categories: categories.filter(c => c.count > 0) }
}

/* ---------------------------------- Cache ------------------------------------ */

// Each server instance keeps the registry for a short while; admin changes clear it
// (other instances catch up within CACHE_MS). Always fresh in development.
const CACHE_MS = import.meta.dev ? 0 : 30_000
let cached: { at: number; value: Promise<Registry> } | null = null
const rendered = new Map<string, SkillDetail>()

export const loadRegistry = (event: H3Event): Promise<Registry> => {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value
  const value = fromDatabase(event)
  cached = { at: Date.now(), value }
  value.catch(() => { if (cached?.value === value) cached = null })
  return value
}

export const invalidateRegistry = () => {
  cached = null
  rendered.clear()
}

/** A published skill (listed or unlisted) by slug. */
export const findSkill = async (event: H3Event, slug: string) =>
  (await loadRegistry(event)).skills.find(s => s.summary.slug === slug)

/** The skill page's data: summary plus the rendered body and table of contents. */
export const skillDetail = (skill: RegistrySkill): SkillDetail => {
  const key = `${skill.summary.slug}|${skill.summary.updatedAt}|${skill.file.length}`
  let detail = import.meta.dev ? undefined : rendered.get(key)
  if (!detail) {
    const { html, toc } = renderMarkdown(skill.body)
    detail = { ...skill.summary, html, toc, listed: skill.listed }
    rendered.set(key, detail)
  }
  return detail
}

/* ---------------------------------- Search ----------------------------------- */

export interface SkillQuery {
  q?: string
  /** Category slug. */
  category?: string
  /** Tag slug. */
  tag?: string
}

/**
 * Filter by category and tag, then match every word of `q` against the title, tags, category,
 * description, slug and body. Results with a query are sorted by how well they match.
 */
export const searchSkills = (skills: RegistrySkill[], { q = '', category = '', tag = '' }: SkillQuery) => {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  const results: { skill: RegistrySkill; score: number }[] = []
  for (const skill of skills) {
    const s = skill.summary
    if (category && s.categorySlug !== category) continue
    if (tag && !s.tags.some(t => slugify(t) === tag)) continue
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

/** Count a download of a published skill (no-op when serving the repo files). */
export const recordDownload = async (event: H3Event, slug: string) => {
  const settings = supabaseSettings(event)
  if (!settings || (await loadRegistry(event)).source !== 'database') return
  const client = createClient(settings.url, settings.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await client.rpc('record_skill_download', { p_slug: slug })
  if (error) console.error('[skills] could not count a download:', error.message)
}
