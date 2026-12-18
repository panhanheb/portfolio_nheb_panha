import type { H3Event } from 'h3'
import { docsOrigin, isDocsHost, isSkillsHost, skillsOrigin, type Locale } from '#shared/locale'
import { normalizeSharePath } from '#shared/shareImage'

/** The portfolio's public pages (sitemap, link-preview screenshots). */
export const PORTFOLIO_PATHS = ['/', '/about', '/services']

/** Title (before the site suffix), description, share image and indexing for a skills-site path. */
export const skillsPageHead = async (
  event: H3Event,
  path: string
): Promise<{ title?: string; description?: string; image?: string; index: boolean }> => {
  const decode = (p: string) => { try { return decodeURIComponent(p) } catch { return p } }
  const parts = path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean).map(decode)
  if (!parts.length) return { index: true }
  if (parts.length === 1 && parts[0] === 'docs') {
    return { title: 'Docs', description: 'Install Agent Skills with npx panha-skills: CLI reference, where each agent reads skills, the SKILL.md format and the public API.', index: true }
  }
  if (parts.length === 1 && parts[0] === 'about') {
    return { title: 'About', description: 'An open registry of Agent Skills from real projects, for Claude Code, Codex, Cursor, OpenCode, Copilot and Gemini CLI.', index: true }
  }
  if (parts[0] === 'dashboard' && parts.length <= 2) {
    const title = parts[1] === 'installed' ? 'Installed skills' : parts[1] === 'favorites' ? 'Favorites' : 'Dashboard'
    return { title, index: false }
  }
  const registry = await loadRegistry(event).catch(() => null)
  if (!registry) return { index: false }

  if (parts.length === 1 && parts[0] === 'search') {
    const q = getQuery(event)
    return { title: 'Search skills', description: 'Search the agent skills by keyword.', index: !q.q }
  }
  if (parts.length === 1) {
    const skill = registry.skills.find(s => s.summary.slug === parts[0])
    if (skill) return { title: skill.summary.title, description: skill.summary.description, image: skill.summary.coverImage ?? undefined, index: skill.listed }
  }
  return { title: 'Not found', index: false }
}

/** Title, description, canonical path and indexing for a docs-site path ("/", "/flutter", "/flutter/widgets"). */
export const docsPageHead = async (
  event: H3Event,
  path: string
): Promise<{ title?: string; description?: string; image?: string; canonical?: string; index: boolean }> => {
  const parts = path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)
  if (!parts.length) return { canonical: '/', index: true }
  if (parts.length > 2) return { title: 'Not found', index: false }
  const data = await loadDocs(event).catch(() => null)
  const topic = data?.topics.find(t => t.slug === parts[0] && t.pages.length)
  if (!topic) return { title: 'Not found', index: false }
  // "/flutter" opens the topic's first page.
  const page = parts[1] ? topic.pages.find(p => p.slug === parts[1]) : topic.pages[0]
  if (!page) return { title: 'Not found', index: false }
  const overview = topic.pages[0] === page
  return {
    title: overview ? topic.title : `${page.title} - ${topic.title}`,
    description: page.summary || topic.description,
    image: topic.coverImage ?? undefined,
    canonical: `/${topic.slug}/${page.slug}`,
    index: true,
  }
}

/** Which of the sites a request is for, and that site's canonical origin. */
export type Site =
  | { kind: 'skills' | 'docs'; origin: string }
  | { kind: 'portfolio'; origin: string; locale: Locale }

export const siteForRequest = (event: H3Event): Site => {
  const host = getRequestHost(event, { xForwardedHost: true })
  if (isSkillsHost(host) || isDocsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = (useRuntimeConfig(event).public.siteUrl as string | undefined) || undefined
    return isSkillsHost(host)
      ? { kind: 'skills', origin: skillsOrigin({ host, protocol }, siteUrl) }
      : { kind: 'docs', origin: docsOrigin({ host, protocol }, siteUrl) }
  }
  const { locale, origins } = getSiteLocale(event)
  return { kind: 'portfolio', origin: origins[locale], locale }
}

/**
 * The page a live link-preview screenshot is taken of, as its canonical path, or null when
 * `path` isn't a public page (unknown, unlisted, private): those share the site's fixed image.
 */
export const sharePagePath = async (event: H3Event, site: Site, path: string): Promise<string | null> => {
  const p = normalizeSharePath(path)
  if (site.kind === 'portfolio') return PORTFOLIO_PATHS.includes(p) ? p : null
  if (site.kind === 'skills') return (await skillsPageHead(event, p)).index ? p : null
  const head = await docsPageHead(event, p)
  return head.index ? head.canonical ?? p : null
}

/** The fixed screenshot of each site's home page (public/image/og/), for when a live one can't be used. */
export const fallbackShareImage = (site: Site): string =>
  site.kind === 'portfolio' ? `/image/og/home-${site.locale}.jpg` : `/image/og/${site.kind}.jpg`
