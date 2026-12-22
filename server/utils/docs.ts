import type { H3Event } from 'h3'
import { DOC_SLUG_PATTERN, checkDocPage, checkDocTopic, cleanDocList } from '#shared/docs'
import type { DocsData, DocsTopicData } from './docsCore'

/*
 * The docs site (doc.<domain>) shows what is written in /admin -> Docs: the doc_topics and
 * doc_pages tables (migrations/0001_init.sql), published rows only. Nothing ships with the code:
 * until a page is published in a published topic, the site is empty.
 */

const CACHE_MS = import.meta.dev ? 0 : 30_000
let cache: { at: number; data: Promise<DocsData> } | null = null

/** Drop the cached docs (the next request reads them again). */
export const invalidateDocs = () => {
  cache = null
}

const NO_DOCS: DocsData = { topics: [] }

const fromDatabase = async (event: H3Event): Promise<DocsData> => {
  const db = getDB(event)
  if (!db) return NO_DOCS
  const [topics = [], pages = []] = (await db.batch([
    sql(db, `SELECT id, slug, title, description, section, icon, tags, related, cover_image, sort, updated_at
             FROM doc_topics WHERE status = 'published' ORDER BY sort, title`),
    // Published pages of published topics only.
    sql(db, `SELECT p.topic_id, p.slug, p.title, p.summary, p.body, p.sort, p.updated_at
             FROM doc_pages p JOIN doc_topics t ON t.id = p.topic_id
             WHERE p.status = 'published' AND t.status = 'published' ORDER BY p.sort, p.title`),
  ])).map(r => (r.results ?? []) as Record<string, any>[])

  const byId = new Map<string, DocsTopicData>()
  const result: DocsTopicData[] = []
  for (const row of topics) {
    const topic: DocsTopicData = {
      slug: String(row.slug ?? ''),
      title: String(row.title ?? ''),
      description: String(row.description ?? ''),
      section: String(row.section ?? '') || 'General',
      icon: String(row.icon ?? '') || 'description',
      tags: cleanDocList(jsonArray(row.tags)),
      related: cleanDocList(jsonArray(row.related)),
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
  for (const row of pages) {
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
 * The published docs. Cached for 30 s. When the database can't be read the request fails
 * (503, the details stay in the server log), so the site offers "Try again" instead of
 * looking empty; failures aren't cached.
 */
export const loadDocs = (event: H3Event): Promise<DocsData> => {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data
  const data = fromDatabase(event).catch((e: unknown) => {
    console.warn(`[docs] database: ${e instanceof Error ? e.message : e}`)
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
