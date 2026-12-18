import type { H3Event } from 'h3'
import { docsOrigin, skillsOrigin } from '#shared/locale'
import { loadDocs } from './docs'
import { docsIndex } from './docsCore'
import { buildLlmsFullTxt, buildLlmsTxt, type LlmsBuildInput } from './llmsCore'
import { getPortfolioContext } from './portfolio'
import { getSiteLocale } from './siteLocale'
import { loadRegistry } from './skillRegistry'

export { buildLlmsFullTxt, buildLlmsTxt }

export const collectLlmsInput = async (event: H3Event): Promise<LlmsBuildInput> => {
  const host = getRequestHost(event, { xForwardedHost: true })
  const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
  const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
  const { origin, origins } = getSiteLocale(event)
  const skillsSiteOrigin = skillsOrigin({ host, protocol }, siteUrl || undefined)
  const docsSiteOrigin = docsOrigin({ host, protocol }, siteUrl || undefined)

  const [portfolio, registry, docsData] = await Promise.all([
    getPortfolioContext(event).catch(() => null),
    loadRegistry(event).catch(() => null),
    loadDocs(event).catch(() => null),
  ])

  const projects = (portfolio?.projects ?? []).map(p => ({
    title: p.title,
    category: p.category,
    description: p.description,
    tags: p.tags,
    demo_url: p.demo_url,
  }))

  const posts = (portfolio?.posts ?? []).filter(p => p.title && p.slug).map(p => ({
    title: p.title,
    category: p.category,
    summary: p.summary,
    slug: p.slug,
    published_at: p.published_at,
    tags: p.tags,
  }))

  const skills = (registry?.skills ?? [])
    .filter(s => s.listed)
    .map(s => ({
      slug: s.summary.slug,
      name: s.summary.title,
      description: s.summary.description,
      category: s.summary.category,
    }))

  const docs = docsData
    ? docsIndex(docsData).sections.flatMap(section =>
        section.topics.flatMap(topic =>
          topic.pages.map(page => ({
            title: page.title,
            topicSlug: topic.slug,
            pageSlug: page.slug,
            description: page.summary || section.name,
          }))
        )
      )
    : []

  const experiences = (portfolio?.experiences ?? []).map(e => ({
    role: e.role,
    company: e.company,
    period: e.period,
    location: e.location,
    summary: e.summary,
  }))

  const skillTerms = [...new Set((portfolio?.content.skills.groups ?? []).flatMap(g => g.items.map(i => i.name)))].filter(Boolean)

  return {
    origin,
    enOrigin: origins.en,
    kmOrigin: origins.km,
    skillsSiteOrigin,
    docsSiteOrigin,
    projects,
    posts,
    skills,
    docs,
    experiences,
    skillTerms,
  }
}
