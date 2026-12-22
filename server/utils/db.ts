import type { H3Event } from 'h3'

/*
 * Cloudflare D1, the database (binding DB): see wrangler.jsonc and migrations/. In `nuxt dev`,
 * Nitro runs it locally through wrangler (stored in .wrangler/state); deployed, it is the real one.
 * Uploaded images are in server/utils/media.ts.
 *
 * Only the small part of the D1 API this app uses is typed here, so the server doesn't depend
 * on @cloudflare/workers-types.
 */

export type SqlValue = string | number | null | ArrayBuffer

export interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success: boolean
  meta: { changes: number; last_row_id: number; [key: string]: unknown }
}

export interface D1PreparedStatement {
  bind(...values: SqlValue[]): D1PreparedStatement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  run(): Promise<D1Result>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>
}

/** The Worker's bindings (wrangler.jsonc): env.DB, env.MEDIA, ... */
export const cloudflareEnv = (event: H3Event) =>
  ((event.context as { cloudflare?: { env?: Record<string, unknown> } }).cloudflare?.env ?? {}) as Record<string, unknown>

/** The D1 database, or null when the Worker has no DB binding (see wrangler.jsonc). */
export const getDB = (event: H3Event): D1Database | null => (cloudflareEnv(event).DB as D1Database | undefined) ?? null

/** The D1 database; a 503 when it isn't bound. */
export const useDB = (event: H3Event): D1Database => {
  const db = getDB(event)
  if (!db) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Database unavailable',
      message: 'The D1 database isn\'t connected (binding "DB" in wrangler.jsonc).',
    })
  }
  return db
}

export const nowIso = () => new Date().toISOString()
export const newId = () => crypto.randomUUID()

/**
 * A value D1 can bind: undefined becomes NULL, booleans 1 / 0, arrays and objects JSON text.
 * (D1 rejects undefined and plain objects.)
 */
export const sqlValue = (value: unknown): SqlValue => {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' || value instanceof ArrayBuffer) return value
  if (typeof value === 'bigint') return Number(value)
  return JSON.stringify(value)
}

/** A prepared statement with its values bound (see sqlValue). */
export const sql = (db: D1Database, query: string, ...values: unknown[]) =>
  values.length ? db.prepare(query).bind(...values.map(sqlValue)) : db.prepare(query)

export const allRows = async <T = Record<string, any>>(db: D1Database, query: string, ...values: unknown[]): Promise<T[]> =>
  (await sql(db, query, ...values).all<T>()).results ?? []

export const firstRow = <T = Record<string, any>>(db: D1Database, query: string, ...values: unknown[]): Promise<T | null> =>
  sql(db, query, ...values).first<T>()

/** Run a write; returns how many rows it changed. */
export const runSql = async (db: D1Database, query: string, ...values: unknown[]): Promise<number> =>
  (await sql(db, query, ...values).run()).meta?.changes ?? 0

/** JSON text from a column, or the fallback when it is missing or not valid JSON. */
export const parseJson = <T>(value: unknown, fallback: T): T => {
  if (value === null || value === undefined || value === '') return fallback
  if (typeof value !== 'string') return value as T
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

/** A JSON array column as an array (anything else gives []). */
export const jsonArray = <T = unknown>(value: unknown): T[] => {
  const v = parseJson<unknown>(value, [])
  return Array.isArray(v) ? (v as T[]) : []
}

/** An INTEGER 0 / 1 column as a boolean; NULL stays null. */
export const toBool = (value: unknown): boolean | null =>
  value === null || value === undefined ? null : value === true || Number(value) === 1

/** "?, ?, ?" for an IN (...) list. */
export const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(', ')

/** The D1 error kinds the API reports differently. */
export const dbErrorKind = (error: unknown): 'duplicate' | 'reference' | 'check' | 'missing_table' | null => {
  const message = error instanceof Error ? error.message : String(error ?? '')
  if (/UNIQUE constraint failed|PRIMARY KEY/i.test(message)) return 'duplicate'
  if (/FOREIGN KEY constraint failed/i.test(message)) return 'reference'
  if (/CHECK constraint failed|NOT NULL constraint failed/i.test(message)) return 'check'
  if (/no such table/i.test(message)) return 'missing_table'
  return null
}

/** Turn a D1 error into an HTTP error the admin can act on (details stay in the log). */
export const failWithDb = (error: unknown, duplicate = 'Another item already uses this value.'): never => {
  if ((error as { statusCode?: number })?.statusCode) throw error
  const kind = dbErrorKind(error)
  if (kind === 'duplicate') throw createError({ statusCode: 409, statusMessage: 'Conflict', message: duplicate, data: { code: 'duplicate' } })
  if (kind === 'reference') throw createError({ statusCode: 409, statusMessage: 'Conflict', message: 'That refers to something that no longer exists. Reload and try again.', data: { code: 'reference' } })
  if (kind === 'check') {
    const detail = (error instanceof Error ? error.message : '').match(/constraint failed: ([\w.]+)/)?.[1]
    throw createError({ statusCode: 422, statusMessage: 'Invalid value', message: `The database refused a value${detail ? ` (${detail})` : ''}. Check the lengths and required fields.`, data: { code: 'invalid' } })
  }
  if (kind === 'missing_table') {
    throw createError({
      statusCode: 503,
      statusMessage: 'Database not set up',
      message: 'The database tables are missing. Run npm run db:migrate (npm run db:migrate:local for the dev server).',
      data: { code: 'missing_table' },
    })
  }
  console.error('[db]', error)
  throw createError({ statusCode: 500, statusMessage: 'Database error', message: 'The database couldn\'t do that. Try again in a moment.' })
}
