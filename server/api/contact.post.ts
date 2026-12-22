const LIMITS = { name: 120, email: 200, type: 80, message: 5000 }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

/** POST /api/contact -> save a message from the contact form (read in /admin -> Messages). */
export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  const name = clean(body?.name, LIMITS.name)
  const email = clean(body?.email, LIMITS.email)
  const type = clean(body?.type, LIMITS.type) || 'General Inquiry'
  const message = clean(body?.message, LIMITS.message)

  if (!name || !email || !message) {
    throw createError({ statusCode: 400, statusMessage: 'Please provide name, email, and message.' })
  }
  if (!EMAIL_RE.test(email)) {
    throw createError({ statusCode: 400, statusMessage: 'Please provide a valid email address.' })
  }

  const db = getDB(event)
  try {
    if (!db) throw new Error('no DB binding')
    await runSql(
      db,
      'INSERT INTO contact_submissions (id, name, email, message, type, status) VALUES (?, ?, ?, ?, ?, ?)',
      newId(), name, email, message, type, 'unread',
    )
  } catch (err) {
    console.error('contact_submissions insert:', err instanceof Error ? err.message : err)
    throw createError({
      statusCode: 503,
      statusMessage: 'Message could not be delivered right now. Please email me directly.'
    })
  }

  return { success: true }
})
