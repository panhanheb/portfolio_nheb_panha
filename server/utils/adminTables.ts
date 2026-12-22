import type { H3Event } from 'h3'
import { checkDocPage, checkDocTopic, cleanDocList } from '#shared/docs'

/*
 * The tables /admin edits through the generic API (server/api/admin/db), with each column's
 * type. Only these tables and columns can be read or written: every name that goes into SQL
 * comes from this list, values are always bound. JSON columns are parsed on the way out and
 * stringified on the way in; flags are booleans to the browser and 0 / 1 in D1.
 */

export type ColumnType = 'text' | 'int' | 'bool' | 'json'

export interface AdminTable {
  columns: Record<string, ColumnType>
  /** Default list order. */
  order: string
  /** Has an updated_at column the server keeps current. */
  updatedAt?: boolean
  /** Only counts are allowed (the table has its own API). */
  countOnly?: boolean
  /** Message for a UNIQUE conflict. */
  duplicate?: string
  /** Problems with a whole row before it is saved (POST), as sentences. */
  validate?: (row: Record<string, unknown>) => string[]
  /** Run after any change (cache invalidation). */
  changed?: () => void
}

const SERVER_COLUMNS = new Set(['id', 'created_at', 'updated_at'])

const text = (v: unknown) => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v))

const docTopicProblems = (r: Record<string, unknown>) =>
  checkDocTopic({
    slug: text(r.slug),
    title: text(r.title),
    description: text(r.description),
    section: text(r.section),
    icon: text(r.icon),
    tags: cleanDocList(r.tags),
    related: cleanDocList(r.related),
    coverImage: text(r.cover_image) || null,
  })

const docPageProblems = (r: Record<string, unknown>) => [
  ...(text(r.topic_id) ? [] : ['The page needs a topic.']),
  ...checkDocPage({ slug: text(r.slug), title: text(r.title), summary: text(r.summary), body: text(r.body) }),
]

export const ADMIN_TABLES: Record<string, AdminTable> = {
  projects: {
    columns: {
      id: 'text', title: 'text', category: 'text', description: 'text', icon: 'text', logo: 'text', link: 'text',
      github_url: 'text', demo_url: 'text', status: 'text', featured: 'bool', tags: 'json', created_at: 'text',
    },
    order: 'created_at',
    duplicate: 'A project with this title already exists.',
    changed: () => invalidatePortfolio(),
  },
  blog_posts: {
    columns: {
      id: 'text', title: 'text', slug: 'text', category: 'text', summary: 'text', content: 'text', read_time: 'text',
      published_at: 'text', author: 'text', tags: 'json', icon: 'text', cover_image: 'text', created_at: 'text',
    },
    order: 'created_at',
    duplicate: 'Another post already uses this slug.',
    changed: () => invalidatePortfolio(),
  },
  experiences: {
    columns: {
      id: 'text', period: 'text', role: 'text', company: 'text', location: 'text', type: 'text', summary: 'text',
      highlights: 'json', tech_stack: 'json', sort_order: 'int', created_at: 'text',
    },
    order: 'sort_order',
    changed: () => invalidatePortfolio(),
  },
  research: {
    columns: {
      id: 'text', title: 'text', title_km: 'text', summary: 'text', summary_km: 'text', category: 'text', authors: 'text',
      venue: 'text', year: 'text', status: 'text', link: 'text', cover_image: 'text', featured: 'bool', sort_order: 'int', created_at: 'text',
    },
    order: 'sort_order',
    changed: () => invalidatePortfolio(),
  },
  contact_submissions: {
    columns: { id: 'text', name: 'text', email: 'text', message: 'text', type: 'text', status: 'text', created_at: 'text' },
    order: 'created_at',
  },
  chat_logs: {
    columns: { id: 'text', user_prompt: 'text', bot_response: 'text', session_id: 'text', created_at: 'text' },
    order: 'created_at',
  },
  chat_replies: {
    columns: { id: 'text', session_id: 'text', message: 'text', created_at: 'text' },
    order: 'created_at',
  },
  doc_topics: {
    columns: {
      id: 'text', slug: 'text', title: 'text', description: 'text', section: 'text', icon: 'text', tags: 'json', related: 'json',
      cover_image: 'text', status: 'text', sort: 'int', created_at: 'text', updated_at: 'text',
    },
    order: 'sort',
    updatedAt: true,
    duplicate: 'Another topic already uses that slug.',
    validate: docTopicProblems,
    changed: () => invalidateDocs(),
  },
  doc_pages: {
    columns: {
      id: 'text', topic_id: 'text', slug: 'text', title: 'text', summary: 'text', body: 'text', status: 'text', sort: 'int',
      created_at: 'text', updated_at: 'text',
    },
    order: 'sort',
    updatedAt: true,
    duplicate: 'This topic already has a page with that slug.',
    validate: docPageProblems,
    changed: () => invalidateDocs(),
  },
  // The dashboard's counter only; skills have their own API (server/api/skills).
  skills: { columns: { id: 'text', status: 'text', created_at: 'text' }, order: 'created_at', countOnly: true },
}

/** The :table route parameter as a known table (404 otherwise). */
export const adminTableParam = (event: H3Event) => {
  const name = getRouterParam(event, 'table') ?? ''
  const table = Object.hasOwn(ADMIN_TABLES, name) ? ADMIN_TABLES[name] : undefined
  if (!table) throw createError({ statusCode: 404, statusMessage: 'Not found', message: `Unknown table "${name}".` })
  return { name, table }
}

/** A database row as the dashboard expects it (JSON parsed, flags as booleans). */
export const adminRowOut = (table: AdminTable, row: Record<string, unknown>) => {
  const out: Record<string, unknown> = {}
  for (const [col, value] of Object.entries(row)) {
    const type = table.columns[col]
    out[col] = type === 'json' ? parseJson(value, []) : type === 'bool' ? toBool(value) : value
  }
  return out
}

/** Writable columns of a request body, typed for D1 (unknown and server-filled columns are dropped). */
export const adminRowIn = (table: AdminTable, input: Record<string, unknown>) => {
  const row: Record<string, unknown> = {}
  for (const [col, value] of Object.entries(input ?? {})) {
    const type = table.columns[col]
    if (!type || SERVER_COLUMNS.has(col)) continue
    if (value === null || value === undefined) row[col] = null
    else if (type === 'json') row[col] = typeof value === 'string' ? parseJson(value, []) : value
    else if (type === 'bool') row[col] = value === true || value === 'true' || value === 1
    else if (type === 'int') row[col] = Number.isFinite(Number(value)) ? Math.round(Number(value)) : null
    else row[col] = typeof value === 'string' ? value : String(value)
  }
  return row
}

const column = (table: AdminTable, name: string) => {
  if (!Object.hasOwn(table.columns, name)) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: `Unknown column "${name}".` })
  return name
}

/** ?eq=column:value (repeatable) -> a WHERE clause and its values. */
export const adminFilters = (table: AdminTable, eq: unknown) => {
  const list = (Array.isArray(eq) ? eq : eq === undefined ? [] : [eq]).map(String)
  const parts: string[] = []
  const values: unknown[] = []
  for (const item of list.slice(0, 5)) {
    const at = item.indexOf(':')
    if (at < 1) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Filters look like column:value.' })
    parts.push(`${column(table, item.slice(0, at))} = ?`)
    values.push(item.slice(at + 1))
  }
  return { where: parts.length ? `WHERE ${parts.join(' AND ')}` : '', values }
}

/** ?order=col.desc,col2.asc -> ORDER BY (default: the table's order, newest / highest first). */
export const adminOrder = (table: AdminTable, order: unknown) => {
  const items = typeof order === 'string' && order ? order.split(',').slice(0, 3) : [`${table.order}.desc`]
  return `ORDER BY ${items
    .map((item) => {
      const [name = '', dir = 'desc'] = item.split('.')
      return `${column(table, name)} ${dir === 'asc' ? 'ASC' : 'DESC'}`
    })
    .join(', ')}`
}

/** ?cols=a,b,c -> the SELECT list (default: every column). */
export const adminColumns = (table: AdminTable, cols: unknown) =>
  typeof cols === 'string' && cols ? cols.split(',').slice(0, 30).map(c => column(table, c.trim())).join(', ') : '*'
