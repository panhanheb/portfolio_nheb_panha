import { DEFAULT_CONTENT } from '#shared/siteContent'

/**
 * PUT /api/admin/content { key, value } (admin) -> save one website section ("profile", or
 * "profile:km" for its Khmer text). The value is a JSON object; the site merges it with the
 * built-in defaults when it reads it (shared/siteContent.ts).
 */
const MAX_BYTES = 200_000

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as { key?: unknown; value?: unknown }
  const key = typeof body.key === 'string' ? body.key : ''
  const [section, lang] = key.split(':')
  if (!section || !Object.hasOwn(DEFAULT_CONTENT, section) || (lang !== undefined && lang !== 'km')) {
    throw createError({ statusCode: 400, statusMessage: 'Bad request', message: `Unknown section "${key}".` })
  }
  if (!body.value || typeof body.value !== 'object' || Array.isArray(body.value)) {
    throw createError({ statusCode: 422, statusMessage: 'Invalid', message: 'A section is saved as an object.' })
  }
  const value = JSON.stringify(body.value)
  if (value.length > MAX_BYTES) throw createError({ statusCode: 413, statusMessage: 'Too large', message: 'This section is too large to save.' })

  try {
    const updated = nowIso()
    await runSql(
      useDB(event),
      'INSERT INTO site_content (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
      key, value, updated,
    )
    invalidatePortfolio()
    return { key, updated_at: updated }
  } catch (e) {
    return failWithDb(e)
  }
})
