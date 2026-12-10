import { DEFAULT_LOCALE, LOCALES, SEO, isSkillsHost, skillsOrigin } from '#shared/locale'
import { SKILLS_SEO } from '#shared/skills'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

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
      const slug = path.replace(/^\/+|\/+$/g, '')
      const skill = slug ? await findAgentSkill(slug).catch(() => undefined) : undefined
      const title = skill ? `${skill.summary.title} · ${SKILLS_SEO.suffix}` : SKILLS_SEO.title
      const description = clip(skill ? skill.summary.description : SKILLS_SEO.description, 300)
      lang = 'en'
      tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        `<meta property="og:url" content="${origin}${path}">`,
        `<meta property="og:image" content="${origin}/image/panha_portrait.jpg">`,
        `<meta property="og:locale" content="en_US">`,
        // An unknown skill shows "not found" in the app: keep it out of search results.
        slug && !skill ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${origin}${path}">`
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
