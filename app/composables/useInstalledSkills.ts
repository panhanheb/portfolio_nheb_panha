import { watch } from 'vue'
import { AGENT_IDS } from '#shared/agents'
import type { InstalledLinkItem } from '#shared/installedLink'
import { SKILL_NAME_PATTERN } from '#shared/skillPath'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

/**
 * The developer dashboard's "installed skills": what `npx panha-skills dashboard` reported
 * (imported from its link), one row per skill, agent and scope. Kept in this browser, and in
 * the account (user_installed_skills, through /api/me/installed) when signed in. The website can't see your
 * disk: this list is only as fresh as the last import.
 */

export interface InstalledSkill {
  slug: string
  /** Agent id from shared/agents.ts ("other" when the CLI didn't say). */
  agent: string
  scope: 'project' | 'global'
  /** null when the skill wasn't installed by panha-skills (version unknown). */
  version: string | null
  installedAt: string
}

const STORAGE_KEY = 'panha-skills:installed'
const MAX = 300

const valid = (i: any): i is InstalledSkill =>
  !!i && typeof i === 'object'
  && typeof i.slug === 'string' && SKILL_NAME_PATTERN.test(i.slug)
  && typeof i.agent === 'string' && /^[a-z0-9-]{1,32}$/.test(i.agent)
  && (i.scope === 'project' || i.scope === 'global')
  && (i.version === null || (typeof i.version === 'string' && i.version.length <= 50))

const key = (i: Pick<InstalledSkill, 'slug' | 'agent' | 'scope'>) => `${i.slug}|${i.agent}|${i.scope}`

const readLocal = (): InstalledSkill[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter(valid).slice(0, MAX) : []
  } catch {
    return []
  }
}

/** Rows for an imported link: one per agent ("other" when it named none). */
export const rowsFromLink = (items: InstalledLinkItem[]): InstalledSkill[] => {
  const now = new Date().toISOString()
  return items.flatMap(item => (item.agents.length ? item.agents : ['other'])
    .filter(agent => agent === 'other' || AGENT_IDS.includes(agent))
    .map(agent => ({ slug: item.slug, agent, scope: item.scope, version: item.version, installedAt: now })))
}

export const useInstalledSkills = () => {
  const auth = useSkillsAuth()
  const items = useState<InstalledSkill[]>('installed-skills', () => [])
  const ready = useState('installed-skills-ready', () => false)
  const synced = useState('installed-skills-synced', () => false)
  const started = useState('installed-skills-started', () => false)

  const set = (list: InstalledSkill[]) => {
    const byKey = new Map<string, InstalledSkill>()
    for (const i of list) if (valid(i)) byKey.set(key(i), i)
    items.value = [...byKey.values()].sort((a, b) => a.slug.localeCompare(b.slug) || a.agent.localeCompare(b.agent)).slice(0, MAX)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value)) } catch {}
  }

  const toRow = (i: InstalledSkill) => ({ slug: i.slug, agent: i.agent, scope: i.scope, version: i.version ?? '', installed_at: i.installedAt })

  const sync = async () => {
    if (!auth.user.value) {
      synced.value = false
      return
    }
    try {
      if (items.value.length) await $fetch('/api/me/installed', { method: 'PUT', body: { rows: items.value.map(toRow) } })
      const data = await $fetch<ReturnType<typeof toRow>[]>('/api/me/installed')
      set(data.map(r => ({ slug: r.slug, agent: r.agent, scope: r.scope, version: r.version || null, installedAt: r.installed_at })))
      synced.value = true
    } catch {
      synced.value = false
    }
  }

  /** Delete rows from the account (server/api/me/installed/remove.post.ts). */
  const removeRemote = (rows: InstalledSkill[]) =>
    $fetch('/api/me/installed/remove', { method: 'POST', body: { items: rows.map(r => ({ slug: r.slug, agent: r.agent, scope: r.scope })) } })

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
  }

  /**
   * Replace what was known about these scopes with an import from the CLI (it reports
   * everything installed, so skills it no longer lists were removed).
   */
  const importRows = async (rows: InstalledSkill[]) => {
    const scopes = new Set(rows.map(r => r.scope))
    const kept = items.value.filter(i => !scopes.has(i.scope))
    const removed = items.value.filter(i => scopes.has(i.scope) && !rows.some(r => key(r) === key(i)))
    set([...kept, ...rows])
    if (auth.user.value) {
      if (removed.length) await removeRemote(removed).catch(() => { synced.value = false })
      await sync()
    }
  }

  const remove = async (item: InstalledSkill) => {
    set(items.value.filter(i => key(i) !== key(item)))
    if (auth.user.value) await removeRemote([item]).catch(() => { synced.value = false })
  }

  const clear = async () => {
    set([])
    if (auth.user.value) await $fetch('/api/me/installed/remove', { method: 'POST', body: { all: true } }).catch(() => { synced.value = false })
  }

  return { items, ready, synced, init, importRows, remove, clear }
}
