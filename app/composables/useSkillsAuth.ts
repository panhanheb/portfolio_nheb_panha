import { computed } from 'vue'
import { useAuth } from '~/composables/useAuth'

/**
 * Developer accounts on the skills site: sign in with GitHub (server/api/auth/github). An
 * account only keeps the user's own favorites and installed skills (server/api/me); admin
 * rights come from admin_users, never from having an account.
 *
 * The session cookie belongs to the skills site (skill.<domain>), separately from /admin.
 */
export const useSkillsAuth = () => {
  const auth = useAuth()

  const user = computed(() => {
    const u = auth.user.value
    if (!u) return null
    return {
      id: u.id,
      email: u.email,
      name: u.name || u.login || u.email?.split('@')[0] || 'Developer',
      // Only https images (GitHub's avatars), never data: or javascript: URLs.
      avatar: u.avatar && /^https:\/\//.test(u.avatar) ? u.avatar : null,
    }
  })

  /** Kept for callers that only check whether someone is signed in. */
  const session = computed(() => (user.value ? { user: user.value } : null))

  /** Back to the current page of the skills site after GitHub. */
  const signInWithGitHub = async () => {
    auth.signInWithGitHub(`${window.location.pathname}${window.location.search}`)
  }

  return {
    session,
    user,
    ready: auth.ready,
    init: auth.init,
    /** "Continue with GitHub" is set up on the server. */
    available: auth.githubEnabled,
    signInWithGitHub,
    signOut: auth.signOut,
  }
}
