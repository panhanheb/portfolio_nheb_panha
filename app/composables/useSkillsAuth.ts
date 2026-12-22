import type { Session } from '@supabase/supabase-js'
import { computed } from 'vue'
import { useSupabase } from '~/composables/useSupabase'

/**
 * Developer accounts on the skills site (Supabase Auth): sign in with GitHub, or with a code
 * sent by email. An account only keeps the user's own favorites and installed skills
 * (row-level security: user_id = auth.uid()); admin rights come from public.admin_users,
 * never from having an account.
 *
 * The session is stored per site (skill.<domain>), separately from the portfolio's /admin.
 */
export const useSkillsAuth = () => {
  const { getClient, isConfigured } = useSupabase()
  const session = useState<Session | null>('skills-auth-session', () => null)
  const ready = useState('skills-auth-ready', () => false)
  const listening = useState('skills-auth-listening', () => false)

  const user = computed(() => {
    const u = session.value?.user
    if (!u) return null
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>
    const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
    const avatar = text(meta.avatar_url)
    return {
      id: u.id,
      email: u.email ?? null,
      name: text(meta.full_name) ?? text(meta.user_name) ?? text(meta.name) ?? u.email?.split('@')[0] ?? 'Developer',
      // Only https images (GitHub's avatars), never data: or javascript: URLs.
      avatar: avatar && /^https:\/\//.test(avatar) ? avatar : null,
    }
  })

  const client = () => {
    const c = getClient()
    if (!c) throw new Error('Accounts are not available on this site.')
    return c
  }

  let pending: Promise<void> | null = null
  const init = (): Promise<void> => {
    if (ready.value || !import.meta.client) return Promise.resolve()
    if (!isConfigured) {
      ready.value = true
      return Promise.resolve()
    }
    pending ??= (async () => {
      const { data } = await client().auth.getSession()
      session.value = data.session
      if (!listening.value) {
        listening.value = true
        client().auth.onAuthStateChange((_event, s) => { session.value = s })
      }
    })()
      .catch(() => {})
      .finally(() => {
        ready.value = true
        pending = null
      })
    return pending
  }

  /** Where to land after signing in: the current page of the skills site. */
  const returnTo = () => `${window.location.origin}${window.location.pathname}`

  const signInWithGitHub = async () => {
    const { error } = await client().auth.signInWithOAuth({ provider: 'github', options: { redirectTo: returnTo() } })
    if (error) throw new Error(friendly(error.message))
  }

  /** Step 1 of email sign-in: send a one-time code (creates the account on first use). */
  const sendCode = async (email: string) => {
    const { error } = await client().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: returnTo() } })
    if (error) throw new Error(friendly(error.message))
  }

  /** Step 2: check the code from the email. */
  const verifyCode = async (email: string, token: string) => {
    const { data, error } = await client().auth.verifyOtp({ email, token, type: 'email' })
    if (error) throw new Error(friendly(error.message))
    session.value = data.session
  }

  const signOut = async () => {
    await client().auth.signOut().catch(() => {})
    session.value = null
  }

  return { session, user, ready, init, available: isConfigured, signInWithGitHub, sendCode, verifyCode, signOut }
}

const friendly = (message: string) => {
  if (/signups? not allowed|not allowed for otp/i.test(message)) return 'New accounts are not open yet. Your favorites are kept in this browser in the meantime.'
  if (/provider is not enabled|unsupported provider/i.test(message)) return 'GitHub sign-in is not set up yet. Use the email code instead.'
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Wait a minute and try again.'
  if (/expired|invalid/i.test(message)) return 'That code is wrong or has expired. Ask for a new one.'
  return message
}
