import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import { DOC_SLUG_PATTERN, checkDocPage, checkDocTopic, cleanDocList } from '#shared/docs'
import type { DocsData, DocsTopicData } from './docsCore'

/*
 * The docs site (doc.<domain>) shows what is written in /admin -> Docs: the doc_topics and
 * doc_pages tables (supabase_schema.sql, section 13). They are read with the anon key, so row
 * level security only ever returns published rows. Nothing ships with the code: until a page is
 * published in a published topic, or while the tables don't exist yet, the site is empty.
 */

const CACHE_MS = import.meta.dev ? 0 : 30_000
let cache: { at: number; data: Promise<DocsData> } | null = null

/** Drop the cached docs (the next request reads them again). */
export const invalidateDocs = () => {
  cache = null
}

const NO_DOCS: DocsData = { topics: [] }

const fromDatabase = async (event: H3Event): Promise<DocsData> => {
  const settings = supabaseSettings(event)
  if (!settings) return NO_DOCS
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
    // Tables not created yet: nothing to show. Anything else is an outage, not "no docs".
    if (isMissingTable(error)) return NO_DOCS
    throw new Error(error.message)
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
  return { topics: result }
}

/**
 * The published docs. Cached for 30 s. When Supabase can't be reached the request fails
 * (503, the details stay in the server log), so the site offers "Try again" instead of
 * looking empty; failures aren't cached.
 */
export const loadDocs = (event: H3Event): Promise<DocsData> => {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data
  const data = fromDatabase(event).catch((e: unknown) => {
    console.warn(`[docs] Supabase: ${e instanceof Error ? e.message : e}`)
    throw createError({ statusCode: 503, statusMessage: 'Service Unavailable', message: 'The docs are unavailable right now. Try again in a moment.' })
  })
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
