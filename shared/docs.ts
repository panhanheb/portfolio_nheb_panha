import type { SkillHeading } from './skills'

/*
 * Panha Docs (doc.<domain>): developer documentation in topics ("Flutter") made of pages
 * ("Introduction", "Installation"). Topics are grouped into sidebar sections ("Frameworks").
 *
 * Two sources (server/utils/docs.ts):
 *   - database  doc_topics / doc_pages, written in /admin -> Docs (supabase_schema.sql, section 13)
 *   - bundled   content/docs in this repository: docs.json (topics and page order) and
 *               <topic>/<page>.md, shown until the database has published docs
 *
 * Shared by the server, the docs site and the admin editor, so all three check the same rules.
 */

export const DOC_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** "logos:flutter" (an Iconify icon) or "home" (a Material Symbols name). */
export const DOC_ICON_PATTERN = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*|[a-z0-9_]+)$/

export const DOC_LIMITS = {
  slug: 60,
  title: 120,
  description: 300,
  summary: 300,
  section: 60,
  icon: 80,
  tags: 8,
  tag: 30,
  related: 6,
  bodyChars: 200_000,
  topics: 200,
  pages: 100,
} as const

export const DOC_STATUSES = ['draft', 'published'] as const
export type DocStatus = (typeof DOC_STATUSES)[number]
export type DocsSource = 'database' | 'bundled'

export const DOCS_SEO = {
  title: 'Panha Docs: personal developer documentation',
  description:
    'Practical guides by Nheb Panha on Flutter, Dart, Nuxt, Laravel, C++, SQL, PostgreSQL, Supabase, Git and Docker: setup, core concepts and the habits that keep projects healthy.',
  /** Appended to each page's title. */
  suffix: 'Panha Docs',
}

/** Where the bundled pages live on GitHub (the docs pages' "edit" link while they come from content/docs). */
export const DOCS_SOURCE_URL = 'https://github.com/panhanheb/portfolio_nheb_panha/blob/main/content/docs'

/** Reading time of a page body in minutes (about 220 words a minute; code counts as words). */
export const docReadingMinutes = (body: string) =>
  Math.max(1, Math.round(body.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length / 220))

/** Iconify names have a colon ("logos:flutter"); anything else is a Material Symbols name ("home"). */
export const isIconifyIcon = (icon: string) => icon.includes(':')

/* ------------------------------- Public API -------------------------------- */

export interface DocPageSummary {
  slug: string
  title: string
  summary: string
  updatedAt: string | null
  /** Reading time in minutes. */
  minutes: number
}

export interface DocTopicSummary {
  slug: string
  title: string
  description: string
  section: string
  icon: string
  tags: string[]
  /** Slugs of related topics (shown as "Related docs"). */
  related: string[]
  coverImage: string | null
  /** In reading order; the first one is the topic's overview. */
  pages: DocPageSummary[]
}

export interface DocSection {
  name: string
  topics: DocTopicSummary[]
}

/** GET /api/docs: everything the sidebar, the home page and the search need. */
export interface DocsIndex {
  source: DocsSource
  sections: DocSection[]
}

export interface DocLink {
  topic: string
  page: string
  title: string
  topicTitle: string
}

export interface DocRelated {
  slug: string
  title: string
  description: string
  icon: string
  /** The topic's first page. */
  page: string
}

/** GET /api/docs/:topic/:page */
export interface DocPageDetail {
  topic: Omit<DocTopicSummary, 'pages'>
  page: {
    slug: string
    title: string
    summary: string
    /** Rendered by shared/markdown.ts in docs mode (raw HTML in the source is escaped). */
    html: string
    toc: SkillHeading[]
    updatedAt: string | null
    /** Reading time in minutes. */
    minutes: number
    /** The topic's first page: shown with the topic's large header. */
    overview: boolean
  }
  prev: DocLink | null
  next: DocLink | null
  related: DocRelated[]
}

/** GET /api/docs/search?q= */
export interface DocSearchResult {
  topic: string
  page: string
  title: string
  topicTitle: string
  icon: string
  /** Plain text around the first match. */
  snippet: string
  /** Id of the heading that matched, to jump to. */
  anchor: string | null
}

/* ------------------------------- Validation -------------------------------- */

export interface DocTopicInput {
  slug: string
  title: string
  description: string
  section: string
  icon: string
  tags: string[]
  related: string[]
  coverImage: string | null
}

export interface DocPageInput {
  slug: string
  title: string
  summary: string
  body: string
}

const checkSlug = (slug: string, what: string): string[] => {
  if (!slug) return [`${what} needs a slug.`]
  if (slug.length > DOC_LIMITS.slug) return [`${what} slug is too long (at most ${DOC_LIMITS.slug} characters).`]
  if (!DOC_SLUG_PATTERN.test(slug)) return [`${what} slug "${slug}" may only use a-z, 0-9 and single hyphens.`]
  return []
}

const checkText = (value: string, label: string, max: number, required: boolean): string[] => {
  if (required && !value.trim()) return [`${label} is required.`]
  if (value.length > max) return [`${label} is too long (at most ${max} characters).`]
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return [`${label} contains control characters.`]
  return []
}

/** Problems with a topic, as sentences for the admin (empty when it's fine). */
export const checkDocTopic = (t: DocTopicInput): string[] => [
  ...checkSlug(t.slug, 'The topic'),
  ...checkText(t.title, 'Title', DOC_LIMITS.title, true),
  ...checkText(t.description, 'Description', DOC_LIMITS.description, false),
  ...checkText(t.section, 'Section', DOC_LIMITS.section, true),
  ...(t.icon && (t.icon.length > DOC_LIMITS.icon || !DOC_ICON_PATTERN.test(t.icon))
    ? [`Icon "${t.icon}" isn't an Iconify name ("logos:flutter") or a Material Symbols name ("home").`]
    : []),
  ...(t.tags.length > DOC_LIMITS.tags ? [`Use at most ${DOC_LIMITS.tags} tags.`] : []),
  ...t.tags.filter(tag => !tag.trim() || tag.length > DOC_LIMITS.tag).map(tag => `Tag "${tag}" must be 1 to ${DOC_LIMITS.tag} characters.`),
  ...(t.related.length > DOC_LIMITS.related ? [`Link at most ${DOC_LIMITS.related} related topics.`] : []),
  ...t.related.filter(r => !DOC_SLUG_PATTERN.test(r)).map(r => `Related topic "${r}" isn't a topic slug.`),
  ...(t.related.includes(t.slug) ? ['A topic can\'t be related to itself.'] : []),
  ...(t.coverImage && !/^https:\/\/\S+$/i.test(t.coverImage) ? ['The cover image must be an https:// link.'] : []),
]

/** Problems with a page, as sentences for the admin (empty when it's fine). */
export const checkDocPage = (p: DocPageInput): string[] => [
  ...checkSlug(p.slug, 'The page'),
  ...checkText(p.title, 'Title', DOC_LIMITS.title, true),
  ...checkText(p.summary, 'Summary', DOC_LIMITS.summary, false),
  ...(p.body.length > DOC_LIMITS.bodyChars ? [`The page is too long (at most ${DOC_LIMITS.bodyChars.toLocaleString('en-US')} characters).`] : []),
  ...(p.body.includes('\u0000') ? ['The page contains binary data.'] : []),
]

/** Tidy a list typed as "Flutter, Dart" or given as an array. */
export const cleanDocList = (value: unknown): string[] => {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    if (typeof item !== 'string') continue
    const v = item.trim()
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase())
      out.push(v)
    }
  }
  return out
}

/** "/flutter/installation" and "/flutter/installation#run-the-app": links between docs pages. */
export const DOC_INTERNAL_LINK = /^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?\/?(?:#[\w-]*)?$/

/** The internal links of a page ("/flutter/installation"), without their #anchors. */
export const docInternalLinks = (body: string): string[] => {
  const links = new Set<string>()
  for (const m of body.matchAll(/\]\((\/[^)\s]*)\)/g)) {
    const url = m[1]!
    if (DOC_INTERNAL_LINK.test(url)) links.add(url.replace(/#.*$/, '').replace(/\/$/, ''))
  }
  return [...links]
}

/* ------------------------------ Bundled docs ------------------------------- */

/**
 * A page file of content/docs: optional frontmatter ("title:", "summary:") between --- lines,
 * then Markdown. A leading "# Title" is used as the title when the frontmatter has none.
 */
export const parseDocFile = (text: string): { title: string; summary: string; body: string } => {
  let rest = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const meta: Record<string, string> = {}
  const fm = rest.match(/^---\n([\s\S]*?)\n---\n?/)
  if (fm) {
    for (const line of fm[1]!.split('\n')) {
      const m = line.match(/^([a-zA-Z]+):\s*(.*)$/)
      if (m) meta[m[1]!.toLowerCase()] = m[2]!.trim().replace(/^(['"])(.*)\1$/, '$2')
    }
    rest = rest.slice(fm[0].length)
  }
  let title = meta.title ?? ''
  const h1 = rest.match(/^\s*#\s+(.+?)\s*#*\s*\n/)
  if (h1) {
    if (!title) title = h1[1]!
    rest = rest.slice(h1[0].length)
  }
  return { title, summary: meta.summary ?? meta.description ?? '', body: rest.replace(/^\n+/, '').replace(/\s+$/, '') + '\n' }
}

export interface BundledDocPage extends DocPageInput {}
export interface BundledDocTopic extends DocTopicInput {
  pages: BundledDocPage[]
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/**
 * Read content/docs: docs.json lists the topics in order, each with its pages in order;
 * `read(topic, page)` returns content/docs/<topic>/<page>.md (or null). Invalid topics and pages
 * are left out and reported in `issues`, so one broken file never takes the site down.
 */
export const buildBundledDocs = (
  manifest: unknown,
  read: (topic: string, page: string) => string | null
): { topics: BundledDocTopic[]; issues: string[] } => {
  const issues: string[] = []
  const list = (manifest as { topics?: unknown } | null)?.topics
  if (!Array.isArray(list)) return { topics: [], issues: ['docs.json has no "topics" list.'] }

  const topics: BundledDocTopic[] = []
  const seen = new Set<string>()
  for (const raw of list.slice(0, DOC_LIMITS.topics)) {
    const t = (raw ?? {}) as Record<string, unknown>
    const topic: BundledDocTopic = {
      slug: str(t.slug),
      title: str(t.title),
      description: str(t.description),
      section: str(t.section) || 'General',
      icon: str(t.icon) || 'description',
      tags: cleanDocList(t.tags),
      related: cleanDocList(t.related),
      coverImage: str(t.coverImage) || null,
      pages: [],
    }
    const problems = checkDocTopic(topic)
    if (seen.has(topic.slug)) problems.push('Another topic already uses this slug.')
    if (problems.length) {
      issues.push(`topic "${topic.slug || '?'}": ${problems.join(' ')}`)
      continue
    }
    seen.add(topic.slug)

    const pageSlugs = Array.isArray(t.pages) ? t.pages.slice(0, DOC_LIMITS.pages) : []
    const seenPages = new Set<string>()
    for (const p of pageSlugs) {
      const slug = str(p)
      if (!DOC_SLUG_PATTERN.test(slug) || seenPages.has(slug)) {
        issues.push(`${topic.slug}: page "${slug}" is not a valid, unique slug.`)
        continue
      }
      const text = read(topic.slug, slug)
      if (text === null) {
        issues.push(`${topic.slug}/${slug}.md is missing.`)
        continue
      }
      const { title, summary, body } = parseDocFile(text)
      const page = { slug, title, summary, body }
      const pageProblems = checkDocPage(page)
      if (pageProblems.length) {
        issues.push(`${topic.slug}/${slug}.md: ${pageProblems.join(' ')}`)
        continue
      }
      seenPages.add(slug)
      topic.pages.push(page)
    }
    if (!topic.pages.length) issues.push(`topic "${topic.slug}" has no pages, so it isn't shown.`)
    topics.push(topic)
  }

  // Related topics must exist.
  const slugs = new Set(topics.map(t => t.slug))
  for (const t of topics) {
    const missing = t.related.filter(r => !slugs.has(r))
    if (missing.length) issues.push(`topic "${t.slug}": related topics not found: ${missing.join(', ')}.`)
    t.related = t.related.filter(r => slugs.has(r))
  }
  return { topics, issues }
}
