import type { H3Event } from 'h3'
import type { AdminSkill, AdminSkillCategory, AdminSkillVersion, SkillInput, SkillStatus } from '#shared/skills'
import { SKILL_SLUG_PATTERN, buildSkillFile, cleanTags, slugify, validateSkill, type SkillIssue } from '#shared/skillFormat'
import { checkSkillFiles, readSkillFiles } from '#shared/skillFiles'
import type { AdminIdentity } from './auth'
import type { D1Database } from './db'

/*
 * Admin side of the skills registry: every write goes through these helpers, called by the
 * /api/skills endpoints after requireSkillAdmin() checked the signed-in admin
 * (server/utils/auth.ts). The tables are in migrations/0001_init.sql.
 */

export interface AdminContext {
  db: D1Database
  admin: AdminIdentity
}

/** Check the request comes from a signed-in admin; returns the database to write to. */
export const requireSkillAdmin = async (event: H3Event): Promise<AdminContext> => {
  const admin = await requireAdmin(event)
  return { db: useDB(event), admin }
}

/** Turn a D1 error into an HTTP error the admin can act on. */
export const failWith = (error: unknown, duplicate = 'Another skill already uses this slug.'): never => failWithDb(error, duplicate)

const invalid = (issues: SkillIssue[]): never => {
  throw createError({ statusCode: 422, statusMessage: 'Invalid skill', message: issues[0]!.message, data: { code: 'invalid', issues } })
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The `:slug` route param of an admin endpoint, which carries the skill's (or category's) id. */
export const idParam = (event: H3Event, name = 'slug') => {
  const id = getRouterParam(event, name) ?? ''
  if (!UUID.test(id)) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Unknown id.' })
  return id
}

export const toAdminSkill = (row: any, downloads = 0): AdminSkill => ({
  id: row.id,
  title: row.title,
  slug: row.slug,
  description: row.description ?? '',
  categoryId: row.category_id ?? null,
  content: row.content ?? '',
  files: readSkillFiles(parseJson(row.files, [])),
  version: row.version ?? '1.0.0',
  tags: jsonArray(row.tags).map(String),
  coverImage: row.cover_image || null,
  status: row.status as SkillStatus,
  isPublic: toBool(row.is_public) !== false,
  featured: !!toBool(row.featured),
  author: row.author ?? '',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  publishedAt: row.published_at ?? null,
  downloads,
})

export const toAdminCategory = (row: any, skills = 0): AdminSkillCategory => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  description: row.description ?? '',
  sortOrder: row.sort_order ?? 0,
  skills,
})

export const toAdminVersion = (row: any): AdminSkillVersion => ({
  id: row.id,
  version: row.version,
  content: row.content,
  files: readSkillFiles(parseJson(row.files, [])),
  changeNotes: row.change_notes ?? '',
  createdAt: row.created_at,
})

const text = (v: unknown, max = 100_000) => (typeof v === 'string' ? v : '').slice(0, max)

/** The editor's JSON body, with every field present and the right type. */
export const readSkillInput = async (event: H3Event): Promise<SkillInput> => {
  const b = ((await readBody(event)) ?? {}) as Record<string, unknown>
  const cover = text(b.coverImage, 2000).trim()
  const categoryId = text(b.categoryId, 64).trim()
  return {
    title: text(b.title, 500).trim(),
    slug: text(b.slug, 200).trim(),
    description: text(b.description, 5000).trim(),
    categoryId: UUID.test(categoryId) ? categoryId : null,
    content: text(b.content, 500_000).replace(/\r\n?/g, '\n'),
    files: readSkillFiles(b.files),
    version: text(b.version, 50).trim() || '1.0.0',
    tags: cleanTags(Array.isArray(b.tags) ? b.tags.map(String) : text(b.tags, 2000)),
    coverImage: /^https?:\/\//i.test(cover) ? cover : null,
    isPublic: b.isPublic !== false,
    featured: b.featured === true,
    author: text(b.author, 200).trim() || 'Nheb Panha',
    changeNotes: text(b.changeNotes, 5000).trim(),
    publish: b.publish === true,
  }
}

/** Keep one spelling per tag: reuse the first spelling ever saved, and record new tags. */
const canonicalTags = async (db: D1Database, tags: string[]) => {
  const slugs = tags.map(slugify).filter(Boolean)
  if (!slugs.length) return tags
  const rows = await allRows<{ name: string; slug: string }>(db, `SELECT name, slug FROM skill_tags WHERE slug IN (${placeholders(slugs.length)})`, ...slugs)
  const known = new Map(rows.map(t => [t.slug, t.name]))
  const fresh = tags.filter(t => slugify(t) && !known.has(slugify(t)))
  if (fresh.length) {
    await db.batch(fresh.map(t => sql(db, 'INSERT INTO skill_tags (id, name, slug) VALUES (?, ?, ?) ON CONFLICT (slug) DO NOTHING', newId(), t, slugify(t))))
  }
  return tags.map(t => known.get(slugify(t)) ?? t)
}

const categoryName = async (db: D1Database, categoryId: string | null) => {
  if (!categoryId) return ''
  const row = await firstRow<{ name: string }>(db, 'SELECT name FROM skill_categories WHERE id = ?', categoryId)
  if (!row) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'That category no longer exists. Pick another one.' })
  return row.name
}

/** Save the version snapshot: the whole SKILL.md and its files, one per version (saving again replaces it). */
const snapshot = async (db: D1Database, row: any, category: string, changeNotes: string) => {
  const file = buildSkillFile({
    slug: row.slug,
    title: row.title,
    description: row.description,
    version: row.version,
    author: row.author,
    category: category || undefined,
    tags: jsonArray(row.tags).map(String),
    featured: !!toBool(row.featured),
    body: row.content,
  })
  const notes = changeNotes.trim()
  // Saving the same version again replaces its copy and dates it now; its notes stay unless new ones are given.
  await runSql(
    db,
    `INSERT INTO skill_versions (id, skill_id, version, content, files, change_notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (skill_id, version) DO UPDATE SET content = excluded.content, files = excluded.files, created_at = excluded.created_at
     ${notes ? ', change_notes = excluded.change_notes' : ''}`,
    newId(), row.id, row.version, file, readSkillFiles(parseJson(row.files, [])), notes, nowIso(),
  )
}

/**
 * Create (no id) or update a skill. Drafts need valid metadata; publishing, and saving a skill
 * that is already published, also need a complete body and a category.
 */
export const saveSkill = async (ctx: AdminContext, input: SkillInput, id?: string): Promise<AdminSkill> => {
  const { db } = ctx
  try {
    let existing: any = null
    if (id) {
      existing = await firstRow(db, 'SELECT * FROM skills WHERE id = ?', id)
      if (!existing) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })
    }

    const category = await categoryName(db, input.categoryId)
    const willBePublished = input.publish || existing?.status === 'published'
    const check = validateSkill({ ...input, category })
    const fileErrors: SkillIssue[] = checkSkillFiles(input.files).map(i => ({ field: 'files', message: i.message }))
    const blockers = [...check.errors, ...fileErrors, ...(willBePublished ? check.publishErrors : [])]
    if (blockers.length) invalid(blockers)

    const row: Record<string, unknown> = {
      title: input.title,
      slug: input.slug,
      description: input.description,
      category_id: input.categoryId,
      content: input.content,
      files: input.files,
      version: input.version,
      tags: await canonicalTags(db, input.tags),
      cover_image: input.coverImage,
      is_public: input.isPublic,
      featured: input.featured,
      author: input.author,
    }
    if (input.publish) {
      row.status = 'published'
      row.published_at = existing?.published_at ?? nowIso()
    }

    let saved: any
    if (existing) {
      row.updated_at = nowIso()
      const cols = Object.keys(row)
      saved = await firstRow(db, `UPDATE skills SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? RETURNING *`, ...cols.map(c => row[c]), id)
    } else {
      const full: Record<string, unknown> = { id: newId(), ...row, status: row.status ?? 'draft', author_id: ctx.admin.email }
      const cols = Object.keys(full)
      saved = await firstRow(db, `INSERT INTO skills (${cols.join(', ')}) VALUES (${placeholders(cols.length)}) RETURNING *`, ...cols.map(c => full[c]))
    }

    await snapshot(db, saved, category, input.changeNotes)
    invalidateRegistry()
    return toAdminSkill(saved)
  } catch (e) {
    return failWith(e)
  }
}

/** Publish (after a full check), unpublish (back to draft) or archive a skill. */
export const setSkillStatus = async (ctx: AdminContext, id: string, status: SkillStatus): Promise<AdminSkill> => {
  const { db } = ctx
  try {
    const row = await firstRow<any>(
      db,
      'SELECT s.*, c.name AS category_name FROM skills s LEFT JOIN skill_categories c ON c.id = s.category_id WHERE s.id = ?',
      id,
    )
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })

    if (status === 'published') {
      const check = validateSkill({
        title: row.title,
        slug: row.slug,
        description: row.description,
        version: row.version,
        category: row.category_name ?? '',
        tags: jsonArray(row.tags).map(String),
        content: row.content,
      })
      const blockers = [...check.errors, ...check.publishErrors]
      if (blockers.length) invalid(blockers)
    }

    const publishedAt = status === 'published' && !row.published_at ? nowIso() : row.published_at
    const saved = await firstRow(db, 'UPDATE skills SET status = ?, published_at = ?, updated_at = ? WHERE id = ? RETURNING *', status, publishedAt, nowIso(), id)
    invalidateRegistry()
    return toAdminSkill(saved)
  } catch (e) {
    return failWith(e)
  }
}

/** Category name -> id, creating the category when it doesn't exist yet. */
export const ensureCategory = async (db: D1Database, name: string): Promise<string | null> => {
  const slug = slugify(name)
  if (!slug) return null
  try {
    await runSql(db, 'INSERT INTO skill_categories (id, name, slug) VALUES (?, ?, ?) ON CONFLICT (slug) DO NOTHING', newId(), name.trim(), slug)
    return (await firstRow<{ id: string }>(db, 'SELECT id FROM skill_categories WHERE slug = ?', slug))?.id ?? null
  } catch (e) {
    return failWith(e, 'A category with this name already exists.')
  }
}

/** Validate a category's name and turn it into a slug. */
export const readCategoryInput = async (event: H3Event) => {
  const b = ((await readBody(event)) ?? {}) as Record<string, unknown>
  const name = text(b.name, 200).replace(/\s+/g, ' ').trim()
  const slug = slugify(name)
  if (!name || !SKILL_SLUG_PATTERN.test(slug)) {
    throw createError({ statusCode: 422, statusMessage: 'Invalid category', message: 'Give the category a name with at least one letter or number.' })
  }
  if (name.length > 60) throw createError({ statusCode: 422, statusMessage: 'Invalid category', message: 'Keep the category name under 60 characters.' })
  return {
    name,
    slug,
    description: text(b.description, 500).trim(),
    sort_order: Number.isFinite(Number(b.sortOrder)) ? Math.round(Number(b.sortOrder)) : 0,
  }
}
