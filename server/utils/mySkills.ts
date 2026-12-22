import { SKILL_NAME_PATTERN } from '#shared/skillPath'

/**
 * Checks for the signed-in user's own skill lists (server/api/me): favorites and installed
 * skills. Each list is per account and capped, so one account can't fill the database.
 */

export const MY_FAVORITES_MAX = 500
export const MY_INSTALLED_MAX = 300

export const isSkillSlug = (v: unknown): v is string => typeof v === 'string' && v.length <= 64 && SKILL_NAME_PATTERN.test(v)

export interface InstalledKey {
  slug: string
  agent: string
  scope: 'project' | 'global'
}

export interface InstalledRow extends InstalledKey {
  version: string
  installed_at: string
}

const isAgent = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,32}$/.test(v)
const isScope = (v: unknown): v is 'project' | 'global' => v === 'project' || v === 'global'

export const readInstalledKey = (v: any): InstalledKey | null =>
  v && isSkillSlug(v.slug) && isAgent(v.agent) && isScope(v.scope) ? { slug: v.slug, agent: v.agent, scope: v.scope } : null

export const readInstalledRow = (v: any): InstalledRow | null => {
  const key = readInstalledKey(v)
  if (!key) return null
  const version = typeof v.version === 'string' ? v.version.slice(0, 50) : ''
  const at = typeof v.installed_at === 'string' ? new Date(v.installed_at) : null
  return { ...key, version, installed_at: at && !Number.isNaN(at.getTime()) ? at.toISOString() : nowIso() }
}

export const badList = (message: string) => createError({ statusCode: 422, statusMessage: 'Invalid list', message })
