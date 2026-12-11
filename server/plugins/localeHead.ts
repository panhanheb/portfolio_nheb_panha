import { DEFAULT_LOCALE, LOCALES, SEO, docsOrigin, isDocsHost, isSkillsHost, skillsOrigin } from '#shared/locale'
import { SKILLS_SEO } from '#shared/skills'
import { DOCS_SEO } from '#shared/docs'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

/** Title (before the site suffix), description, share image and indexing for a skills-site path. */
const skillsPageHead = async (
  event: Parameters<typeof getQuery>[0],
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

  if (parts.length === 1 && parts[0] === 'categories') {
    const names = registry.categories.map(c => c.name).join(', ')
    return { title: 'Skill categories', description: `Browse the agent skills by category${names ? `: ${names}` : ''}.`, index: true }
  }
  if (parts.length === 1 && parts[0] === 'search') {
    const q = getQuery(event)
    return { title: 'Search skills', description: 'Search the agent skills by keyword, category or tag.', index: !q.q && !q.tag && !q.category }
  }
  if (parts.length === 2 && parts[0] === 'tags') {
    const tag = listTags(registry.skills).find(t => t.slug === parts[1])
    return tag
      ? { title: `Skills tagged “${tag.name}”`, description: `${tag.count} agent ${tag.count === 1 ? 'skill' : 'skills'} tagged ${tag.name}.`, index: true }
      : { title: 'Tag not found', index: false }
  }
  if (parts.length === 1) {
    const skill = registry.skills.find(s => s.summary.slug === parts[0])
    if (skill) return { title: skill.summary.title, description: skill.summary.description, image: skill.summary.coverImage ?? undefined, index: skill.listed }
  }
  return { title: 'Not found', index: false }
}

/** Title, description, canonical path and indexing for a docs-site path ("/", "/flutter", "/flutter/widgets"). */
const docsPageHead = async (
  event: Parameters<typeof getQuery>[0],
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

/**
 * The site is a client-rendered SPA, so the HTML shell is the only thing crawlers see before JS runs.
 * Write the language-specific <html lang>, title, description, canonical and hreflang links into it,
 * based on the domain: example.com = English, km.example.com = Khmer, skill.example.com = the
 * agent-skills site (English, its own titles per skill page).
 */
export default defineNitroPlugin(nitroApp => {
  nitroApp.hooks.hook('render:html', async (html, { event }) => {
    const path = event.path.split(/[?#]/)[0] || '/'
    const host = getRequestHost(event, { xForwardedHost: true })
    let lang: string
    let tags: string[]

    if (isSkillsHost(host)) {
      const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
      const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
      const origin = skillsOrigin({ host, protocol }, siteUrl || undefined)
      const page = await skillsPageHead(event, path)
      const title = page.title ? `${page.title} · ${SKILLS_SEO.suffix}` : SKILLS_SEO.title
      const description = clip(page.description ?? SKILLS_SEO.description, 300)
      const image = page.image ?? `${origin}/image/panha_portrait.jpg`
      lang = 'en'
      tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        `<meta property="og:url" content="${origin}${path}">`,
        `<meta property="og:image" content="${esc(image)}">`,
        `<meta property="og:locale" content="en_US">`,
        // Unknown and unlisted pages stay out of search results.
        page.index ? `<link rel="canonical" href="${origin}${path}">` : `<meta name="robots" content="noindex">`
      ]
    } else if (isDocsHost(host)) {
      const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
      const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
      const origin = docsOrigin({ host, protocol }, siteUrl || undefined)
      const page = await docsPageHead(event, path)
      const title = page.title ? `${page.title} · ${DOCS_SEO.suffix}` : DOCS_SEO.title
      const description = clip(page.description ?? DOCS_SEO.description, 300)
      const image = page.image ?? `${origin}/image/panha_portrait.jpg`
      lang = 'en'
      tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        `<meta property="og:url" content="${origin}${page.canonical ?? path}">`,
        `<meta property="og:image" content="${esc(image)}">`,
        `<meta property="og:locale" content="en_US">`,
        page.index ? `<link rel="canonical" href="${origin}${page.canonical ?? path}">` : `<meta name="robots" content="noindex">`
      ]
    } else {
      const { locale, origins } = getSiteLocale(event)
      const seo = SEO[locale]
      const isAdmin = path.startsWith('/admin')
      lang = locale
      tags = [
        `<title>${esc(seo.title)}</title>`,
        `<meta name="description" content="${esc(seo.description)}">`,
        `<meta property="og:title" content="${esc(seo.title)}">`,
        `<meta property="og:description" content="${esc(seo.description)}">`,
        `<meta property="og:url" content="${origins[locale]}${path}">`,
        `<meta property="og:image" content="${origins[locale]}/image/panha_portrait.jpg">`,
        `<meta property="og:locale" content="${seo.ogLocale}">`,
        ...LOCALES.filter(l => l !== locale).map(l => `<meta property="og:locale:alternate" content="${SEO[l].ogLocale}">`)
      ]
      if (!isAdmin) {
        tags.push(
          `<link rel="canonical" href="${origins[locale]}${path}">`,
          ...LOCALES.map(l => `<link rel="alternate" hreflang="${SEO[l].hreflang}" href="${origins[l]}${path}">`),
          `<link rel="alternate" hreflang="x-default" href="${origins[DEFAULT_LOCALE]}${path}">`
        )
      }
    }

    html.htmlAttrs = html.htmlAttrs.map(attrs => attrs.replace(/\blang="[^"]*"/, '')).filter(Boolean)
    html.htmlAttrs.push(`lang="${lang}"`)

    // Drop the generic tags from nuxt.config so each appears once, in the right language.
    html.head = html.head.map(chunk =>
      chunk
        .replace(/<title>[\s\S]*?<\/title>/g, '')
        .replace(/<meta (?:name|property)="(?:description|og:title|og:description|og:url|og:image|og:locale)"[^>]*>/g, '')
    )
    html.head.unshift(tags.join('\n'))
  })
})
