import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import { DOC_SLUG_PATTERN, buildBundledDocs, checkDocPage, checkDocTopic, cleanDocList, type BundledDocTopic } from '#shared/docs'
import type { DocsData, DocsTopicData } from './docsCore'

/*
 * Where the docs site (doc.<domain>) gets its pages:
 *
 *   1. database  doc_topics / doc_pages (supabase_schema.sql, section 13), written in /admin -> Docs.
 *                Read with the anon key, so row level security only ever returns published rows.
 *   2. bundled   content/docs in this repository (nitro.serverAssets), when the database isn't
 *                set up, can't be reached, or has no published docs yet.
 *
 * One source at a time, never mixed: once you publish docs in /admin, the site shows those.
 * /admin -> Docs -> "Import bundled docs" copies content/docs into the database first.
 */

const CACHE_MS = import.meta.dev ? 0 : 30_000
let cache: { at: number; data: Promise<DocsData> } | null = null

/** Drop the cached docs (the next request reads them again). */
export const invalidateDocs = () => {
  cache = null
}

/* ------------------------------ content/docs ------------------------------- */

const readAsset = async (key: string): Promise<string | null> => {
  const value = await useStorage('assets:docs').getItemRaw(key)
  if (typeof value === 'string') return value
  return value ? new TextDecoder().decode(value as Uint8Array) : null
}

/** content/docs: docs.json and the pages it lists. Problems are logged, never thrown. */
export const readBundledDocs = async (): Promise<{ topics: BundledDocTopic[]; issues: string[] }> => {
  let manifest: unknown = null
  try {
    const raw = await readAsset('docs.json')
    manifest = raw ? JSON.parse(raw) : null
  } catch {
    return { topics: [], issues: ['content/docs/docs.json is not valid JSON.'] }
  }
  // Read the pages docs.json names (slugs only, so no path can leave content/docs).
  const texts = new Map<string, string>()
  const topics = (manifest as { topics?: unknown })?.topics
  for (const t of Array.isArray(topics) ? topics : []) {
    const slug = typeof t?.slug === 'string' ? t.slug : ''
    if (!DOC_SLUG_PATTERN.test(slug)) continue
    for (const p of Array.isArray(t.pages) ? t.pages : []) {
      if (typeof p !== 'string' || !DOC_SLUG_PATTERN.test(p)) continue
      const text = await readAsset(`${slug}:${p}.md`)
      if (text !== null) texts.set(`${slug}/${p}`, text)
    }
  }
  return buildBundledDocs(manifest, (topic, page) => texts.get(`${topic}/${page}`) ?? null)
}

const fromBundled = async (): Promise<DocsData> => {
  const { topics, issues } = await readBundledDocs()
  if (issues.length) console.warn(`[docs] content/docs: ${issues.join(' | ')}`)
  return {
    source: 'bundled',
    topics: topics.map(t => ({ ...t, pages: t.pages.map(p => ({ ...p, updatedAt: null })) })),
  }
}

/* -------------------------------- Database --------------------------------- */

const fromDatabase = async (event: H3Event): Promise<DocsData | null> => {
  const settings = supabaseSettings(event)
  if (!settings) return null
  const client = createClient(settings.url, settings.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const [topics, pages] = await Promise.all([
    client
      .from('doc_topics')
      .select('id, slug, title, description, section, icon, tags, related, cover_image, sort, updated_at')
      .eq('status', 'published')
      .order('sort')
      .order('title'),
    client
      .from('doc_pages')
      .select('topic_id, slug, title, summary, body, sort, updated_at')
      .eq('status', 'published')
      .order('sort')
      .order('title'),
  ])
  const error = topics.error ?? pages.error
  if (error) {
    if (!isMissingTable(error)) console.warn(`[docs] Supabase: ${error.message}`)
    return null
  }

  const byId = new Map<string, DocsTopicData>()
  const result: DocsTopicData[] = []
  for (const row of topics.data ?? []) {
    const topic: DocsTopicData = {
      slug: String(row.slug ?? ''),
      title: String(row.title ?? ''),
      description: String(row.description ?? ''),
      section: String(row.section ?? '') || 'General',
      icon: String(row.icon ?? '') || 'description',
      tags: cleanDocList(row.tags),
      related: cleanDocList(row.related),
      coverImage: typeof row.cover_image === 'string' && row.cover_image ? row.cover_image : null,
      pages: [],
    }
    const problems = checkDocTopic(topic)
    if (problems.length) {
      console.warn(`[docs] topic "${topic.slug}" left out: ${problems.join(' ')}`)
      continue
    }
    byId.set(String(row.id), topic)
    result.push(topic)
  }
  for (const row of pages.data ?? []) {
    const topic = byId.get(String(row.topic_id))
    if (!topic) continue
    const page = {
      slug: String(row.slug ?? ''),
      title: String(row.title ?? ''),
      summary: String(row.summary ?? ''),
      body: String(row.body ?? '').replace(/\r\n?/g, '\n'),
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    }
    const problems = checkDocPage(page)
    if (problems.length || topic.pages.some(p => p.slug === page.slug)) {
      console.warn(`[docs] page "${topic.slug}/${page.slug}" left out: ${problems.join(' ') || 'duplicate slug'}`)
      continue
    }
    topic.pages.push(page)
  }
  const slugs = new Set(result.map(t => t.slug))
  for (const t of result) t.related = t.related.filter(r => slugs.has(r) && r !== t.slug)
  return { source: 'database', topics: result }
}

/** The docs to serve: the database's published docs, or content/docs. Cached for 30 s. */
export const loadDocs = (event: H3Event): Promise<DocsData> => {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data
  const data = (async (): Promise<DocsData> => {
    const db = await fromDatabase(event).catch((e: unknown) => {
      console.warn(`[docs] Supabase: ${e instanceof Error ? e.message : e}`)
      return null
    })
    if (db && db.topics.some(t => t.pages.length)) return db
    return fromBundled()
  })()
  cache = { at: Date.now(), data }
  data.catch(() => {
    if (cache?.data === data) cache = null
  })
  return data
}

/** A route parameter that must be a docs slug (404 otherwise). */
export const docSlugParam = (event: H3Event, name: string) => {
  const value = getRouterParam(event, name) ?? ''
  if (!DOC_SLUG_PATTERN.test(value) || value.length > 60) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'No such page.' })
  return value
}
