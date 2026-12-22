import { computed } from 'vue'

/**
 * Who is signed in on this site (server/utils/auth.ts): a GitHub account (skills site), an
 * admin (/admin), or nobody. The session is an HttpOnly cookie per host, so /admin on the main
 * domain and the skills site each have their own.
 */
export interface AuthUser {
  id: string
  login: string | null
  name: string
  email: string | null
  avatar: string | null
}

interface AuthState {
  user: AuthUser | null
  admin: { email: string } | null
  /** "Continue with GitHub" is set up on the server. */
  github: boolean
}

const SIGNED_OUT: AuthState = { user: null, admin: null, github: false }

/** The server's message for a failed API call (or a generic one). */
export const apiErrorMessage = (e: any, fallback = 'Something went wrong. Try again.'): string => {
  const d = e?.data ?? {}
  if (typeof d.message === 'string' && d.message) return d.message
  if (typeof d.statusMessage === 'string' && d.statusMessage) return d.statusMessage
  if (/failed to fetch|network/i.test(String(e?.message))) return "Can't reach the server. Check your connection and try again."
  return fallback
}

/** What ?auth_error=<reason> (from a GitHub sign-in that failed) means. */
export const authErrorText = (reason: string) => ({
  github_not_configured: 'GitHub sign-in is not set up on this site yet.',
  github_cancelled: 'GitHub sign-in was cancelled.',
  github_state: 'That sign-in link expired. Try again.',
  github_failed: "GitHub sign-in didn't work. Try again in a moment.",
} as Record<string, string>)[reason] ?? ''

let pending: Promise<void> | null = null

export const useAuth = () => {
  const state = useState<AuthState>('auth-state', () => ({ ...SIGNED_OUT }))
  const ready = useState('auth-ready', () => false)

  const refresh = async () => {
    try {
      state.value = await $fetch<AuthState>('/api/auth/me')
    } catch {
      state.value = { ...SIGNED_OUT }
    } finally {
      ready.value = true
    }
  }

  /** Load once per page view (later calls wait for the same request). */
  const init = (): Promise<void> => {
    if (ready.value || !import.meta.client) return Promise.resolve()
    pending ??= refresh().finally(() => { pending = null })
    return pending
  }

  const signInWithPassword = async (email: string, password: string) => {
    await $fetch('/api/auth/login', { method: 'POST', body: { email, password } })
    await refresh()
  }

  /** Leaves the page for GitHub; comes back to returnTo (this page by default). */
  const signInWithGitHub = (returnTo = `${location.pathname}${location.search}${location.hash}`) => {
    window.location.href = `/api/auth/github?returnTo=${encodeURIComponent(returnTo)}`
  }

  const signOut = async () => {
    await $fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    state.value = { ...state.value, user: null, admin: null }
  }

  const changePassword = async (password: string) => {
    await $fetch('/api/auth/password', { method: 'POST', body: { password } })
  }

  return {
    state,
    ready,
    user: computed(() => state.value.user),
    admin: computed(() => state.value.admin),
    githubEnabled: computed(() => state.value.github),
    init,
    refresh,
    signInWithPassword,
    signInWithGitHub,
    signOut,
    changePassword,
  }
}
