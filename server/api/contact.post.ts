import { createClient } from '@supabase/supabase-js'

const LIMITS = { name: 120, email: 200, type: 80, message: 5000 }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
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

  let supabaseSaved = false

  // Save to Supabase (read in Admin -> Messages)
  const supabaseUrl = config.public.supabaseUrl as string
  const supabaseKey = (config.supabaseServiceRoleKey || config.public.supabaseAnonKey) as string

  if (supabaseUrl && supabaseKey && supabaseUrl.startsWith('http')) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey)
      const { error } = await supabase
        .from('contact_submissions')
        .insert([{ name, email, message, type, status: 'unread' }])
      if (error) console.warn('Supabase insert warning:', error.message)
      else supabaseSaved = true
    } catch (err: any) {
      console.error('Supabase insert exception:', err?.message || err)
    }
  }

  if (!supabaseSaved) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Message could not be delivered right now. Please email me directly.'
    })
  }

  return { success: true, supabaseSaved }
})
