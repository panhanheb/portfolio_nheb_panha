import { watch } from 'vue'
import { SKILL_NAME_PATTERN } from '#shared/skillPath'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

/**
 * Favorite skills. Always kept in this browser (localStorage), so they work without an
 * account; when signed in they're also saved to the account (skill_favorites, through /api/me/favorites) and the
 * two lists are merged on sign-in.
 *   const { favorites, isFavorite, toggle, init } = useSkillFavorites()
 */

const STORAGE_KEY = 'panha-skills:favorites'
const MAX = 500

const readLocal = (): string[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string' && SKILL_NAME_PATTERN.test(s)).slice(0, MAX) : []
  } catch {
    return []
  }
}

const writeLocal = (slugs: string[]) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs.slice(0, MAX))) } catch {}
}

export const useSkillFavorites = () => {
  const auth = useSkillsAuth()
  /** Newest first. */
  const favorites = useState<string[]>('skill-favorites', () => [])
  const ready = useState('skill-favorites-ready', () => false)
  const synced = useState('skill-favorites-synced', () => false)
  const started = useState('skill-favorites-started', () => false)

  const set = (slugs: string[]) => {
    favorites.value = [...new Set(slugs)].slice(0, MAX)
    writeLocal(favorites.value)
  }

  /** Merge this browser's favorites into the account's, then use the account's list. */
  const sync = async () => {
    if (!auth.user.value) {
      synced.value = false
      return
    }
    try {
      const remote = (await $fetch<{ slug: string }[]>('/api/me/favorites')).map(r => r.slug)
      const missing = favorites.value.filter(s => !remote.includes(s))
      if (missing.length) await $fetch('/api/me/favorites', { method: 'POST', body: { slugs: missing } })
      set([...favorites.value.filter(s => missing.includes(s)), ...remote])
      synced.value = true
    } catch {
      synced.value = false
    }
  }

  const init = async () => {
    if (started.value || !import.meta.client) return
    started.value = true
    set(readLocal())
    ready.value = true
    await auth.init()
    await sync()
    watch(() => auth.user.value?.id, (id, before) => {
      if (id && id !== before) sync()
      if (!id) synced.value = false
    })
    // Another tab changed them.
    window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) favorites.value = readLocal() })
  }

  const isFavorite = (slug: string) => favorites.value.includes(slug)

  /** Add or remove; returns whether it is now a favorite. */
  const toggle = async (slug: string): Promise<boolean> => {
    if (!SKILL_NAME_PATTERN.test(slug)) return false
    const adding = !isFavorite(slug)
    set(adding ? [slug, ...favorites.value] : favorites.value.filter(s => s !== slug))
    if (auth.user.value) {
      const request = adding
        ? $fetch('/api/me/favorites', { method: 'POST', body: { slugs: [slug] } })
        : $fetch(`/api/me/favorites/${encodeURIComponent(slug)}`, { method: 'DELETE' })
      await request.catch(() => { synced.value = false })
    }
    return adding
  }

  return { favorites, ready, synced, init, isFavorite, toggle }
}
