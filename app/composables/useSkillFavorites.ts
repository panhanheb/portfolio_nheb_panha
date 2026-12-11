import { watch } from 'vue'
import { SKILL_NAME_PATTERN } from '#shared/skillPath'
import { useSkillsAuth } from '~/composables/useSkillsAuth'
import { useSupabase } from '~/composables/useSupabase'

/**
 * Favorite skills. Always kept in this browser (localStorage), so they work without an
 * account; when signed in they're also saved to the account (public.skill_favorites) and the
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
  const { getClient } = useSupabase()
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
    const client = getClient()
    if (!client || !auth.user.value) {
      synced.value = false
      return
    }
    const { data, error } = await client.from('skill_favorites').select('slug, created_at').order('created_at', { ascending: false })
    if (error) {
      synced.value = false
      return
    }
    const remote = (data ?? []).map(r => r.slug as string)
    const missing = favorites.value.filter(s => !remote.includes(s))
    if (missing.length) {
      await client.from('skill_favorites').upsert(missing.map(slug => ({ slug })), { onConflict: 'user_id,slug', ignoreDuplicates: true })
    }
    set([...favorites.value.filter(s => missing.includes(s)), ...remote])
    synced.value = true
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
    const client = getClient()
    if (client && auth.user.value) {
      const { error } = adding
        ? await client.from('skill_favorites').upsert({ slug }, { onConflict: 'user_id,slug', ignoreDuplicates: true })
        : await client.from('skill_favorites').delete().eq('slug', slug)
      if (error) synced.value = false
    }
    return adding
  }

  return { favorites, ready, synced, init, isFavorite, toggle }
}
