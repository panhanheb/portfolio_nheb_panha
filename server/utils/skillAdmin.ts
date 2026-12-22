import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import type { AdminSkill, AdminSkillCategory, AdminSkillVersion, SkillInput, SkillStatus } from '#shared/skills'
import { SKILL_SLUG_PATTERN, buildSkillFile, cleanTags, slugify, validateSkill, type SkillIssue } from '#shared/skillFormat'
import { checkSkillFiles, readSkillFiles } from '#shared/skillFiles'

/*
 * Admin side of the skills registry: every write goes through these helpers, called by the
 * /api/skills endpoints. The caller sends their Supabase session token; the server checks
 * public.is_admin() for it and then queries as that user, so the database's row level
 * security applies to every write as well. The service-role key is never used here.
 */

export interface AdminContext {
  client: SupabaseClient
  token: string
}

/** Check the request comes from a signed-in admin; returns a Supabase client acting as them. */
export const requireSkillAdmin = async (event: H3Event): Promise<AdminContext> => {
  const settings = supabaseSettings(event)
  if (!settings) {
    throw createError({ statusCode: 503, statusMessage: 'Supabase is not configured', message: 'Supabase is not configured on the server (NUXT_PUBLIC_SUPABASE_URL, NUXT_PUBLIC_SUPABASE_ANON_KEY).' })
  }
  const token = getHeader(event, 'authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: 'Sign in to /admin first.' })

  const client = createClient(settings.url, settings.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data, error } = await client.rpc('is_admin')
  if (error) {
    const badToken = /jwt|token|unauthori/i.test(error.message) || (error.code ?? '').startsWith('PGRST3')
    throw createError(badToken
      ? { statusCode: 401, statusMessage: 'Unauthorized', message: 'Your session has ended. Sign in again.' }
      : { statusCode: 503, statusMessage: 'Supabase error', message: `Supabase: ${error.message}` })
  }
  if (data !== true) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'This account is not an admin.' })
  return { client, token }
}

/** Turn a Supabase error into an HTTP error the admin can act on. */
export const failWith = (error: { code?: string; message: string }, duplicate = 'Another skill already uses this slug.'): never => {
  if (isMissingTable(error)) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Registry not set up',
      message: 'The skills tables are missing. Run section 10 of supabase_schema.sql in the Supabase SQL editor.',
      data: { code: 'registry_missing' },
    })
  }
  if (error.code === '23505') throw createError({ statusCode: 409, statusMessage: 'Conflict', message: duplicate })
  if (error.code === '42501') throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'The database refused the change (row level security). Is this account in admin_users?' })
  throw createError({ statusCode: 500, statusMessage: 'Database error', message: error.message })
}

/** skills.files / skill_versions.files don't exist yet (section 12 of supabase_schema.sql not run). */
export const isMissingFilesColumn = (error: { code?: string; message?: string } | null | undefined) =>
  !!error && (error.code === 'PGRST204' || error.code === '42703') && /\bfiles\b/.test(error.message ?? '')

const filesMissing = (): never => {
  throw createError({
    statusCode: 503,
    statusMessage: 'Skill files not set up',
    message: 'Storing files with a skill needs section 12 of supabase_schema.sql. Run it in the Supabase SQL editor, then save again.',
    data: { code: 'files_missing' },
  })
}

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
  files: readSkillFiles(row.files),
  version: row.version ?? '1.0.0',
  tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
  coverImage: row.cover_image || null,
  status: row.status as SkillStatus,
  isPublic: row.is_public !== false,
  featured: !!row.featured,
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
  files: readSkillFiles(row.files),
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
const canonicalTags = async (client: SupabaseClient, tags: string[]) => {
  if (!tags.length) return []
  const { data, error } = await client.from('skill_tags').select('name, slug').in('slug', tags.map(slugify))
  if (error) failWith(error)
  const known = new Map((data ?? []).map((t: any) => [t.slug as string, t.name as string]))
  const fresh = tags.filter(t => !known.has(slugify(t))).map(t => ({ name: t, slug: slugify(t) }))
  if (fresh.length) {
    const { error: insertError } = await client.from('skill_tags').upsert(fresh, { onConflict: 'slug', ignoreDuplicates: true })
    if (insertError) failWith(insertError)
  }
  return tags.map(t => known.get(slugify(t)) ?? t)
}

const categoryName = async (client: SupabaseClient, categoryId: string | null) => {
  if (!categoryId) return ''
  const { data, error } = await client.from('skill_categories').select('name').eq('id', categoryId).maybeSingle()
  if (error) failWith(error)
  if (!data) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'That category no longer exists. Pick another one.' })
  return (data as any).name as string
}

/** Save the version snapshot: the whole SKILL.md, one per version (saving again replaces it). */
const snapshot = async (client: SupabaseClient, row: any, category: string, changeNotes: string) => {
  const file = buildSkillFile({
    slug: row.slug,
    title: row.title,
    description: row.description,
    version: row.version,
    author: row.author,
    category: category || undefined,
    tags: row.tags ?? [],
    featured: row.featured,
    body: row.content,
  })
  // Saving the same version again replaces its copy and dates it now; its notes stay unless new ones are given.
  const snap: Record<string, unknown> = { skill_id: row.id, version: row.version, content: file, created_at: new Date().toISOString() }
  if (changeNotes.trim()) snap.change_notes = changeNotes.trim()
  // The skill's extra files go into the snapshot too, once section 12 has added the column.
  if ('files' in row) snap.files = readSkillFiles(row.files)
  let { error } = await client.from('skill_versions').upsert(snap, { onConflict: 'skill_id,version' })
  if (isMissingFilesColumn(error) && !readSkillFiles(row.files).length) {
    delete snap.files
    ;({ error } = await client.from('skill_versions').upsert(snap, { onConflict: 'skill_id,version' }))
  }
  if (isMissingFilesColumn(error)) filesMissing()
  if (error) failWith(error)
}

/**
 * Create (no id) or update a skill. Drafts need valid metadata; publishing, and saving a skill
 * that is already published, also need a complete body and a category.
 */
export const saveSkill = async (ctx: AdminContext, input: SkillInput, id?: string): Promise<AdminSkill> => {
  const { client } = ctx
  let existing: any = null
  if (id) {
    const { data, error } = await client.from('skills').select('*').eq('id', id).maybeSingle()
    if (error) failWith(error)
    if (!data) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })
    existing = data
  }

  const category = await categoryName(client, input.categoryId)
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
    version: input.version,
    tags: await canonicalTags(client, input.tags),
    cover_image: input.coverImage,
    is_public: input.isPublic,
    featured: input.featured,
    author: input.author,
  }
  if (input.publish) {
    row.status = 'published'
    row.published_at = existing?.published_at ?? new Date().toISOString()
  }
  // Before section 12 runs there is no files column: leave it out unless there are files to store.
  if (input.files.length || (existing && 'files' in existing)) row.files = input.files

  let saved: any
  if (id) {
    const { data, error } = await client.from('skills').update(row).eq('id', id).select('*').single()
    if (isMissingFilesColumn(error)) filesMissing()
    if (error) failWith(error)
    saved = data
  } else {
    const { data: user } = await client.auth.getUser(ctx.token)
    const { data, error } = await client
      .from('skills')
      .insert({ ...row, status: row.status ?? 'draft', author_id: user?.user?.id ?? null })
      .select('*')
      .single()
    if (isMissingFilesColumn(error)) filesMissing()
    if (error) failWith(error)
    saved = data
  }

  await snapshot(client, saved, category, input.changeNotes)
  invalidateRegistry()
  return toAdminSkill(saved)
}

/** Publish (after a full check), unpublish (back to draft) or archive a skill. */
export const setSkillStatus = async (ctx: AdminContext, id: string, status: SkillStatus): Promise<AdminSkill> => {
  const { client } = ctx
  const { data: row, error } = await client.from('skills').select('*, category:skill_categories(name)').eq('id', id).maybeSingle()
  if (error) failWith(error)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That skill no longer exists.' })

  if (status === 'published') {
    const check = validateSkill({
      title: row.title,
      slug: row.slug,
      description: row.description,
      version: row.version,
      category: row.category?.name ?? '',
      tags: row.tags ?? [],
      content: row.content,
    })
    const blockers = [...check.errors, ...check.publishErrors]
    if (blockers.length) invalid(blockers)
  }

  const patch: Record<string, unknown> = { status }
  if (status === 'published' && !row.published_at) patch.published_at = new Date().toISOString()
  const { data, error: updateError } = await client.from('skills').update(patch).eq('id', id).select('*').single()
  if (updateError) failWith(updateError)
  invalidateRegistry()
  return toAdminSkill(data)
}

/** Category name -> id, creating the category when it doesn't exist yet. */
export const ensureCategory = async (client: SupabaseClient, name: string): Promise<string | null> => {
  const slug = slugify(name)
  if (!slug) return null
  const { data, error } = await client.from('skill_categories').select('id').eq('slug', slug).maybeSingle()
  if (error) failWith(error)
  if (data) return (data as any).id
  const { data: created, error: insertError } = await client.from('skill_categories').insert({ name: name.trim(), slug }).select('id').single()
  if (insertError) failWith(insertError)
  return (created as any).id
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
