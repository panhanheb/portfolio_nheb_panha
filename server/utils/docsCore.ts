import type { SkillHeading } from '#shared/skills'
import type {
  DocLink,
  DocPageDetail,
  DocRelated,
  DocSearchResult,
  DocSection,
  DocTopicSummary,
  DocsIndex,
  DocsSource,
} from '#shared/docs'
import { docReadingMinutes } from '#shared/docs'
import { renderMarkdown, stripInline } from '#shared/markdown'

/*
 * The docs site's data, whatever its source (server/utils/docs.ts loads it): the sidebar index,
 * one page with its neighbours, and search. Pure functions with explicit imports, so the tests
 * can use them without Nitro.
 */

export interface DocsPageData {
  slug: string
  title: string
  summary: string
  body: string
  updatedAt: string | null
}

export interface DocsTopicData {
  slug: string
  title: string
  description: string
  section: string
  icon: string
  tags: string[]
  related: string[]
  coverImage: string | null
  /** In reading order. */
  pages: DocsPageData[]
}

export interface DocsData {
  source: DocsSource
  /** In sidebar order. Topics without pages are left out of everything public. */
  topics: DocsTopicData[]
}

/* ------------------------------ Rendering cache ----------------------------- */

interface Rendered {
  html: string
  toc: SkillHeading[]
  /** Lowercased plain text of the page, for search. */
  text: string
}

// Keyed by the page object: a reload of the docs (every 30 s at most) makes new objects, so
// stale entries are dropped with them.
const renderedPages = new WeakMap<DocsPageData, Rendered>()

/** Markdown -> searchable text: no code fences, link targets or emphasis marks. */
export const plainDocText = (body: string) =>
  body
    .replace(/^\s*:::.*$/gm, ' ')
    .replace(/^\s*```.*$/gm, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const renderDocPage = (page: DocsPageData): Rendered => {
  let r = renderedPages.get(page)
  if (!r) {
    const { html, toc } = renderMarkdown(page.body, { mode: 'doc' })
    r = { html, toc, text: plainDocText(page.body) }
    renderedPages.set(page, r)
  }
  return r
}

/* ---------------------------------- Index ----------------------------------- */

const visible = (data: DocsData) => data.topics.filter(t => t.pages.length)

const topicSummary = (t: DocsTopicData): DocTopicSummary => ({
  slug: t.slug,
  title: t.title,
  description: t.description,
  section: t.section,
  icon: t.icon,
  tags: t.tags,
  related: t.related,
  coverImage: t.coverImage,
  pages: t.pages.map(p => ({ slug: p.slug, title: p.title, summary: p.summary, updatedAt: p.updatedAt, minutes: docReadingMinutes(p.body) })),
})

/** Sections in the order their first topic appears. */
export const docsIndex = (data: DocsData): DocsIndex => {
  const sections: DocSection[] = []
  for (const t of visible(data)) {
    let section = sections.find(s => s.name === t.section)
    if (!section) sections.push((section = { name: t.section, topics: [] }))
    section.topics.push(topicSummary(t))
  }
  return { source: data.source, sections }
}

/* ---------------------------------- A page ---------------------------------- */

export const findDocPage = (data: DocsData, topicSlug: string, pageSlug: string) => {
  const topic = visible(data).find(t => t.slug === topicSlug)
  const page = topic?.pages.find(p => p.slug === pageSlug)
  return topic && page ? { topic, page } : null
}

const link = (t: DocsTopicData, p: DocsPageData): DocLink => ({ topic: t.slug, page: p.slug, title: p.title, topicTitle: t.title })

const relatedOf = (all: DocsTopicData[], topic: DocsTopicData, limit = 3): DocRelated[] => {
  const pick = (t: DocsTopicData): DocRelated => ({ slug: t.slug, title: t.title, description: t.description, icon: t.icon, page: t.pages[0]!.slug })
  const chosen = topic.related.map(slug => all.find(t => t.slug === slug)).filter((t): t is DocsTopicData => !!t)
  // Nothing chosen in /admin: other topics of the same section.
  const fallback = all.filter(t => t.section === topic.section && t.slug !== topic.slug)
  return (chosen.length ? chosen : fallback).slice(0, limit).map(pick)
}

/** One page, rendered, with the pages before and after it (across topics, in sidebar order). */
export const docPageDetail = (data: DocsData, topicSlug: string, pageSlug: string): DocPageDetail | null => {
  const found = findDocPage(data, topicSlug, pageSlug)
  if (!found) return null
  const { topic, page } = found
  const all = visible(data)
  const order = all.flatMap(t => t.pages.map(p => ({ t, p })))
  const at = order.findIndex(x => x.t === topic && x.p === page)
  const prev = at > 0 ? order[at - 1]! : null
  const next = at >= 0 && at < order.length - 1 ? order[at + 1]! : null
  const { html, toc } = renderDocPage(page)
  const { pages: _pages, ...summary } = topicSummary(topic)
  return {
    topic: summary,
    page: {
      slug: page.slug,
      title: page.title,
      summary: page.summary,
      html,
      toc,
      updatedAt: page.updatedAt,
      minutes: docReadingMinutes(page.body),
      overview: topic.pages[0] === page,
    },
    prev: prev ? link(prev.t, prev.p) : null,
    next: next ? link(next.t, next.p) : null,
    related: relatedOf(all, topic),
  }
}

/* ---------------------------------- Search ---------------------------------- */

const SNIPPET = 90

const snippetAround = (text: string, at: number) => {
  if (at < 0) return text.slice(0, SNIPPET * 2).trim() + (text.length > SNIPPET * 2 ? '…' : '')
  const start = Math.max(0, at - SNIPPET)
  const end = Math.min(text.length, at + SNIPPET)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`
}

/**
 * Pages matching every word of `q`, best first. Titles count most, then the topic, the
 * headings, the summary and finally the text.
 */
export const searchDocs = (data: DocsData, q: string, limit = 20): DocSearchResult[] => {
  const words = q.toLowerCase().split(/\s+/).map(w => w.trim()).filter(w => w.length >= 2).slice(0, 8)
  if (!words.length) return []
  const results: (DocSearchResult & { score: number })[] = []
  for (const t of visible(data)) {
    const topicText = `${t.title} ${t.tags.join(' ')}`.toLowerCase()
    for (const p of t.pages) {
      const r = renderDocPage(p)
      const title = p.title.toLowerCase()
      const summary = p.summary.toLowerCase()
      const headings = r.toc.map(h => ({ ...h, lower: h.text.toLowerCase() }))
      const text = r.text.toLowerCase()
      let score = 0
      let all = true
      for (const w of words) {
        const inTitle = title.includes(w)
        const inTopic = topicText.includes(w)
        const inHeading = headings.some(h => h.lower.includes(w))
        const inSummary = summary.includes(w)
        const inText = text.includes(w)
        if (!(inTitle || inTopic || inHeading || inSummary || inText)) { all = false; break }
        score += (inTitle ? 10 : 0) + (inTopic ? 6 : 0) + (inHeading ? 5 : 0) + (inSummary ? 3 : 0) + (inText ? 1 : 0)
      }
      if (!all) continue
      const heading = headings.find(h => words.some(w => h.lower.includes(w))) ?? null
      const where = words.map(w => text.indexOf(w)).filter(i => i >= 0)
      results.push({
        topic: t.slug,
        page: p.slug,
        title: p.title,
        topicTitle: t.title,
        icon: t.icon,
        snippet: where.length ? snippetAround(r.text, Math.min(...where)) : stripInline(p.summary),
        anchor: heading && !words.some(w => title.includes(w)) ? heading.id : null,
        score,
      })
    }
  }
  return results
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit)
    .map(({ score: _score, ...r }) => r)
}
