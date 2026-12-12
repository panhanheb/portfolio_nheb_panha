import type { SkillDetail, SkillSort, SkillSummary } from '#shared/skills'
import { isSkillsHost, originForLocale, skillsOrigin } from '#shared/locale'

export interface SkillSearch { q?: string; sort?: SkillSort; installable?: boolean }
export interface SkillSearchPage { items: SkillSummary[]; total: number }

/**
 * The skills registry's public data (/api/skills). Used by the skills site (skill.example.com)
 * and by the portfolio's home section, header and footer links.
 *   const { skills, load, skillsUrl } = useAgentSkills()
 *   await load()            -> fills `skills` (every listed skill) once per page load
 *   skillsUrl('/my-skill')  -> "https://skill.example.com/my-skill" (or "/my-skill" on that site)
 */
export const useAgentSkills = () => {
  const skills = useState<SkillSummary[] | null>('agent-skills', () => null)
  const failed = useState('agent-skills-failed', () => false)

  let pending: Promise<SkillSummary[]> | null = null
  const load = (): Promise<SkillSummary[]> => {
    if (skills.value) return Promise.resolve(skills.value)
    pending ??= $fetch<SkillSummary[]>('/api/skills')
      .then(list => {
        failed.value = false
        skills.value = list
        return list
      })
      .catch(() => {
        failed.value = true
        skills.value = []
        return []
      })
      .finally(() => { pending = null })
    return pending
  }

  /** Server-side search: every word of `q` must match. */
  const toQuery = (params: SkillSearch) =>
    Object.fromEntries(Object.entries(params).filter(([, v]) => v).map(([k, v]) => [k, v === true ? '1' : v]))

  /** One page of results; the total comes from the X-Total-Count header. */
  const searchPage = async (params: SkillSearch, page: number, pageSize = 12): Promise<SkillSearchPage> => {
    const res = await $fetch.raw<SkillSummary[]>('/api/skills', { query: { ...toQuery(params), page, pageSize } })
    const items = res._data ?? []
    const total = Number(res.headers.get('x-total-count'))
    return { items, total: Number.isFinite(total) ? total : items.length }
  }

  const getSkill = (slug: string) => $fetch<SkillDetail>(`/api/skills/${encodeURIComponent(slug)}`)

  /** The SKILL.md file (Copy). */
  const markdownUrl = (slug: string) => `/api/skills/${encodeURIComponent(slug)}.md`
  /** The SKILL.md file as a download, counted (Download button, install command). */
  const downloadUrl = (slug: string) => `/api/skills/${encodeURIComponent(slug)}/download`

  const onSkillsSite = () => import.meta.client && isSkillsHost(window.location.host)

  /** Link to a page of the skills site, from either site. Call in the browser (onMounted / events). */
  const skillsUrl = (path = '/'): string => {
    if (onSkillsSite()) return path
    const { siteUrl } = useRuntimeConfig().public
    return skillsOrigin(window.location, siteUrl || undefined) + path
  }

  /** The portfolio's home page (English), from the skills site. */
  const portfolioUrl = (): string => {
    const { siteUrl } = useRuntimeConfig().public
    return originForLocale('en', window.location, siteUrl || undefined) + '/'
  }

  return { skills, failed, load, searchPage, getSkill, markdownUrl, downloadUrl, skillsUrl, portfolioUrl, onSkillsSite }
}
