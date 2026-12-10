import type { SkillDetail, SkillSummary } from '#shared/skills'
import { isSkillsHost, originForLocale, skillsOrigin } from '#shared/locale'

/**
 * Agent skills (agent/*.md), served by /api/skills. Used by the skills site (skill.example.com)
 * and by the portfolio's home section, header and footer links.
 *   const { skills, load, skillsUrl } = useAgentSkills()
 *   await load()            -> fills `skills` once per page load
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

  const getSkill = (slug: string) => $fetch<SkillDetail>(`/api/skills/${encodeURIComponent(slug)}`)

  /** URL of the raw SKILL.md file. */
  const markdownUrl = (slug: string) => `/api/skills/${encodeURIComponent(slug)}.md`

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

  return { skills, failed, load, getSkill, markdownUrl, skillsUrl, portfolioUrl, onSkillsSite }
}
