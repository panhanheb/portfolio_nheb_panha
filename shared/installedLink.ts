import { AGENT_IDS } from './agents'
import { isSemver } from './semver'
import { SKILL_NAME_PATTERN } from './skillPath'

/*
 * `npx panha-skills dashboard` prints a link that carries the list of installed skills to the
 * website's dashboard: https://skill.nhebpanha.cyou/dashboard/installed#import=<data>.
 * The data sits in the URL fragment, so it never reaches a server; the page asks before saving
 * it. Format: base64url(JSON [[slug, version, "agent,agent", "p" | "g"], ...]).
 * Everything is validated on decode: it is user-controlled input.
 */

export interface InstalledLinkItem {
  slug: string
  version: string | null
  agents: string[]
  scope: 'project' | 'global'
}

export const INSTALLED_LINK_MAX = 100

const toBase64Url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))

export const encodeInstalledLink = (items: InstalledLinkItem[]): string =>
  toBase64Url(JSON.stringify(items.slice(0, INSTALLED_LINK_MAX).map(i => [
    i.slug,
    i.version ?? '',
    i.agents.filter(a => AGENT_IDS.includes(a)).join(','),
    i.scope === 'global' ? 'g' : 'p',
  ])))

/** The items in a link's data, or null when it isn't valid. */
export const decodeInstalledLink = (data: string): InstalledLinkItem[] | null => {
  if (!data || data.length > 20_000 || !/^[A-Za-z0-9_-]+$/.test(data)) return null
  let raw: unknown
  try {
    raw = JSON.parse(fromBase64Url(data))
  } catch {
    return null
  }
  if (!Array.isArray(raw)) return null
  const out: InstalledLinkItem[] = []
  const seen = new Set<string>()
  for (const row of raw.slice(0, INSTALLED_LINK_MAX)) {
    if (!Array.isArray(row) || row.length !== 4 || !row.every(v => typeof v === 'string')) continue
    const [slug, version, agents, scope] = row as string[]
    if (!SKILL_NAME_PATTERN.test(slug!) || slug!.length > 64) continue
    if (scope !== 'p' && scope !== 'g') continue
    const key = `${slug}:${scope}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      slug: slug!,
      version: version && isSemver(version) ? version : null,
      agents: [...new Set(agents!.split(',').filter(a => AGENT_IDS.includes(a)))],
      scope: scope === 'g' ? 'global' : 'project',
    })
  }
  return out
}
