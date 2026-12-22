import { AdminApiError, useAdmin } from '~/composables/useAdmin'
import { apiErrorMessage } from '~/composables/useAuth'
import type { DocStatus } from '#shared/docs'

/** A row of doc_topics (migrations/0001_init.sql). */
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

/** A row of doc_pages, without its body (loaded when the page is opened). */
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

const TOPIC_COLUMNS = 'id,slug,title,description,section,icon,tags,related,cover_image,status,sort,updated_at'
const PAGE_COLUMNS = 'id,topic_id,slug,title,summary,status,sort,updated_at'

/** The server already words its errors for the admin (duplicate slugs, invalid fields). */
export const docsErrorMessage = (e: any): string => e?.message || String(e)

/** The docs tables don't exist yet (the D1 migration has not been applied). */
export const isMissingDocsTables = (e: any) => e?.code === 'missing_table'

/**
 * Admin access to the docs tables, through the dashboard's API (server/api/admin/db). The
 * server checks the admin session and validates topics and pages (shared/docs.ts) on save.
 */
export const useDocsAdmin = () => {
  const { save, update, remove } = useAdmin()

  const get = <T>(table: 'doc_topics' | 'doc_pages', query: Record<string, string>) =>
    $fetch<T>(`/api/admin/db/${table}`, { query }).catch((e: any) => {
      throw new AdminApiError(apiErrorMessage(e), e?.statusCode ?? 0, e?.data?.data?.code)
    })

  const listTopics = async (): Promise<DocTopicRow[]> =>
    (await get<DocTopicRow[]>('doc_topics', { cols: TOPIC_COLUMNS, order: 'sort.asc,title.asc' }))
      .map(r => ({ ...r, tags: Array.isArray(r.tags) ? r.tags : [], related: Array.isArray(r.related) ? r.related : [] }))

  const listPages = (): Promise<DocPageRow[]> => get<DocPageRow[]>('doc_pages', { cols: PAGE_COLUMNS, order: 'sort.asc,title.asc' })

  const getPageBody = async (id: string): Promise<string> => {
    const rows = await get<{ body: string }[]>('doc_pages', { cols: 'body', eq: `id:${id}` })
    if (!rows.length) throw new Error('That page no longer exists.')
    return String(rows[0]?.body ?? '')
  }

  /** Insert (no id) or update a topic; returns the saved row. */
  const saveTopic = (fields: DocTopicFields, id?: string): Promise<DocTopicRow> =>
    save<DocTopicRow>('doc_topics', id ? { ...fields, id } : fields)

  /** Insert (no id) or update a page; returns the saved row (the body is left out of the list). */
  const savePage = async (fields: DocPageFields, id?: string): Promise<DocPageRow> => {
    const { body: _body, ...row } = await save<DocPageRow & { body?: string; created_at?: string }>('doc_pages', id ? { ...fields, id } : fields)
    return row
  }

  const setStatus = async (table: 'doc_topics' | 'doc_pages', id: string, status: DocStatus) => {
    await update(table, id, { status })
  }

  /** Write sort = position for rows whose position changed. */
  const reorder = async (table: 'doc_topics' | 'doc_pages', rows: { id: string; sort: number }[]) => {
    const changed = rows.map((r, i) => ({ ...r, next: (i + 1) * 10 })).filter(r => r.sort !== r.next)
    await Promise.all(changed.map(r => update(table, r.id, { sort: r.next })))
  }

  /** Deleting a topic deletes its pages too (ON DELETE CASCADE). */
  const removeRow = async (table: 'doc_topics' | 'doc_pages', id: string) => {
    await remove(table, id)
  }

  return { listTopics, listPages, getPageBody, saveTopic, savePage, setStatus, reorder, removeRow }
}
