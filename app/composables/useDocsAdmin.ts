import { useSupabase } from '~/composables/useSupabase'
import type { BundledDocTopic, DocStatus } from '#shared/docs'

/** A row of public.doc_topics (supabase_schema.sql, section 13). */
export interface DocTopicRow {
  id: string
  slug: string
  title: string
  description: string
  section: string
  icon: string
  tags: string[]
  related: string[]
  cover_image: string | null
  status: DocStatus
  sort: number
  updated_at: string
}

/** A row of public.doc_pages, without its body (loaded when the page is opened). */
export interface DocPageRow {
  id: string
  topic_id: string
  slug: string
  title: string
  summary: string
  status: DocStatus
  sort: number
  updated_at: string
}

export type DocTopicFields = Omit<DocTopicRow, 'id' | 'updated_at'>
export type DocPageFields = Omit<DocPageRow, 'id' | 'updated_at'> & { body: string }

export interface DocsImportResult {
  topicsAdded: number
  pagesAdded: number
  skipped: string[]
  issues: string[]
}

const TOPIC_COLUMNS = 'id, slug, title, description, section, icon, tags, related, cover_image, status, sort, updated_at'
const PAGE_COLUMNS = 'id, topic_id, slug, title, summary, status, sort, updated_at'

/** Postgres/PostgREST errors as sentences for the admin. */
export const docsErrorMessage = (e: any): string => {
  const msg: string = e?.message || String(e)
  if (e?.code === '23505') return /doc_pages/.test(msg) ? 'This topic already has a page with that slug.' : 'Another topic already uses that slug.'
  if (e?.code === '23514') return `The database refused a value (${msg.replace(/^.*constraint "([^"]+)".*$/, '$1')}). Check the slug, lengths and cover link.`
  if (e?.code === '42501' || /row-level security/i.test(msg)) return 'Only admins can change docs. Sign in again with an admin account.'
  return msg
}

/** Missing doc_topics / doc_pages tables (section 13 of supabase_schema.sql not run yet). */
export const isMissingDocsTables = (e: any) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || (/doc_(topics|pages)/.test(String(e?.message)) && /does not exist|schema cache/i.test(String(e?.message)))

/**
 * Admin access to the docs tables. Writes go straight to Supabase as the signed-in user,
 * so row level security (public.is_admin()) decides what is allowed, as for the other panels.
 */
export const useDocsAdmin = () => {
  const { getClient } = useSupabase()
  const client = () => {
    const c = getClient()
    if (!c) throw new Error('Supabase is not configured. Set NUXT_PUBLIC_SUPABASE_URL and NUXT_PUBLIC_SUPABASE_ANON_KEY.')
    return c
  }

  const listTopics = async (): Promise<DocTopicRow[]> => {
    const { data, error } = await client().from('doc_topics').select(TOPIC_COLUMNS).order('sort').order('title')
    if (error) throw error
    return (data ?? []).map(r => ({ ...r, tags: Array.isArray(r.tags) ? r.tags : [], related: Array.isArray(r.related) ? r.related : [] })) as DocTopicRow[]
  }

  const listPages = async (): Promise<DocPageRow[]> => {
    const { data, error } = await client().from('doc_pages').select(PAGE_COLUMNS).order('sort').order('title')
    if (error) throw error
    return (data ?? []) as DocPageRow[]
  }

  const getPageBody = async (id: string): Promise<string> => {
    const { data, error } = await client().from('doc_pages').select('body').eq('id', id).single()
    if (error) throw error
    return String(data?.body ?? '')
  }

  /** Insert (no id) or update a topic; returns the saved row. */
  const saveTopic = async (fields: DocTopicFields, id?: string): Promise<DocTopicRow> => {
    const q = id
      ? client().from('doc_topics').update(fields).eq('id', id)
      : client().from('doc_topics').insert([fields])
    const { data, error } = await q.select(TOPIC_COLUMNS).single()
    if (error) throw error
    return data as unknown as DocTopicRow
  }

  /** Insert (no id) or update a page; returns the saved row (without its body). */
  const savePage = async (fields: DocPageFields, id?: string): Promise<DocPageRow> => {
    const q = id
      ? client().from('doc_pages').update(fields).eq('id', id)
      : client().from('doc_pages').insert([fields])
    const { data, error } = await q.select(PAGE_COLUMNS).single()
    if (error) throw error
    return data as unknown as DocPageRow
  }

  const setStatus = async (table: 'doc_topics' | 'doc_pages', id: string, status: DocStatus) => {
    const { error } = await client().from(table).update({ status }).eq('id', id)
    if (error) throw error
  }

  /** Write sort = position for rows whose position changed. */
  const reorder = async (table: 'doc_topics' | 'doc_pages', rows: { id: string; sort: number }[]) => {
    const changed = rows.map((r, i) => ({ ...r, next: (i + 1) * 10 })).filter(r => r.sort !== r.next)
    const results = await Promise.all(changed.map(r => client().from(table).update({ sort: r.next }).eq('id', r.id)))
    const failed = results.find(r => r.error)
    if (failed?.error) throw failed.error
  }

  /** Deleting a topic deletes its pages too (ON DELETE CASCADE). */
  const removeRow = async (table: 'doc_topics' | 'doc_pages', id: string) => {
    const { error } = await client().from(table).delete().eq('id', id)
    if (error) throw error
  }

  /**
   * Copy the repo's content/docs into the database. Never overwrites: a topic that exists
   * (same slug) keeps its fields and only gets the pages it doesn't have yet.
   */
  const importBundled = async (status: DocStatus): Promise<DocsImportResult> => {
    const bundled = await $fetch<{ topics: BundledDocTopic[]; issues: string[] }>('/api/docs/bundled')
    const result: DocsImportResult = { topicsAdded: 0, pagesAdded: 0, skipped: [], issues: bundled.issues }
    const topics = await listTopics()
    const pages = await listPages()
    const bySlug = new Map(topics.map(t => [t.slug, t]))
    let sort = topics.reduce((max, t) => Math.max(max, t.sort), 0)

    for (const t of bundled.topics) {
      let row = bySlug.get(t.slug)
      if (row) {
        result.skipped.push(`${t.slug} (topic exists)`)
      } else {
        sort += 10
        row = await saveTopic({
          slug: t.slug,
          title: t.title,
          description: t.description,
          section: t.section,
          icon: t.icon,
          tags: t.tags,
          related: t.related,
          cover_image: t.coverImage,
          status,
          sort,
        })
        bySlug.set(t.slug, row)
        result.topicsAdded++
      }
      const have = pages.filter(p => p.topic_id === row!.id)
      const haveSlugs = new Set(have.map(p => p.slug))
      let pageSort = have.reduce((max, p) => Math.max(max, p.sort), 0)
      for (const p of t.pages) {
        if (haveSlugs.has(p.slug)) {
          result.skipped.push(`${t.slug}/${p.slug} (page exists)`)
          continue
        }
        pageSort += 10
        await savePage({ topic_id: row.id, slug: p.slug, title: p.title, summary: p.summary, body: p.body, status, sort: pageSort })
        result.pagesAdded++
      }
    }
    return result
  }

  return { listTopics, listPages, getPageBody, saveTopic, savePage, setStatus, reorder, removeRow, importBundled }
}
