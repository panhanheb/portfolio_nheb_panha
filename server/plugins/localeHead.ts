import { DEFAULT_LOCALE, LOCALES, SEO, docsOrigin, isDocsHost, isSkillsHost, skillsOrigin } from '#shared/locale'
import { SKILLS_SEO } from '#shared/skills'
import { DOCS_SEO } from '#shared/docs'
import { serializeJsonLd } from '#shared/structuredData'
import { SHARE_IMAGE, normalizeSharePath, shareImageUrl } from '#shared/shareImage'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

/**
 * Link-preview image (Telegram, Facebook, LinkedIn, X...): a live screenshot of the page
 * (server/routes/_og.jpg.ts), or the cover image set for it in the admin.
 */
const shareImageTags = (url: string, alt: string, screenshot: boolean) => [
  `<meta property="og:image" content="${esc(url)}">`,
  // Only the screenshots' size is known; with it, apps can draw the preview on the first share.
  ...(screenshot ? [`<meta property="og:image:width" content="${SHARE_IMAGE.width}">`, `<meta property="og:image:height" content="${SHARE_IMAGE.height}">`] : []),
  `<meta property="og:image:alt" content="${esc(alt)}">`
]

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
      lang = 'en'
      tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        `<meta property="og:url" content="${origin}${path}">`,
        ...(page.image
          ? shareImageTags(page.image, title, false)
          : shareImageTags(page.index ? shareImageUrl(origin, path) : `${origin}/image/og/skills.jpg`, title, true)),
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
      lang = 'en'
      tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        `<meta property="og:url" content="${origin}${page.canonical ?? path}">`,
        ...(page.image
          ? shareImageTags(page.image, title, false)
          : shareImageTags(page.index ? shareImageUrl(origin, page.canonical ?? path) : `${origin}/image/og/docs.jpg`, title, true)),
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
        ...shareImageTags(
          PORTFOLIO_PATHS.includes(normalizeSharePath(path)) ? shareImageUrl(origins[locale], path) : `${origins[locale]}/image/og/home-${locale}.jpg`,
          seo.title,
          true
        ),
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

    // Structured data is added in Nitro's document render hook so it is present in the
    // first HTTP response even though the interactive app itself currently uses ssr: false.
    if (!path.startsWith('/admin')) {
      const graph = await personalStructuredDataForRequest(event).catch(() => null)
      if (graph) {
        // Keep a single source of JSON-LD on the document; this also prevents an accidental
        // page-level duplicate if another head integration is added later.
        html.head = html.head.filter(chunk => !/<script\b[^>]*application\/ld\+json/i.test(chunk))
        html.head.push(`<script type="application/ld+json">${serializeJsonLd(graph)}</script>`)
      }
    }
  })
})
