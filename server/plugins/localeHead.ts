import { DEFAULT_LOCALE, LOCALES, SEO } from '#shared/locale'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * The site is a client-rendered SPA, so the HTML shell is the only thing crawlers see before JS runs.
 * Write the language-specific <html lang>, title, description, canonical and hreflang links into it,
 * based on the domain: example.com = English, km.example.com = Khmer.
 */
export default defineNitroPlugin(nitroApp => {
  nitroApp.hooks.hook('render:html', (html, { event }) => {
    const { locale, origins } = getSiteLocale(event)
    const seo = SEO[locale]
    const path = event.path.split(/[?#]/)[0] || '/'
    const isAdmin = path.startsWith('/admin')

    html.htmlAttrs = html.htmlAttrs.map(attrs => attrs.replace(/\blang="[^"]*"/, '')).filter(Boolean)
    html.htmlAttrs.push(`lang="${locale}"`)

    const tags = [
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

    // Drop the generic tags from nuxt.config so each appears once, in the right language.
    html.head = html.head.map(chunk =>
      chunk
        .replace(/<title>[\s\S]*?<\/title>/g, '')
        .replace(/<meta (?:name|property)="(?:description|og:title|og:description|og:url|og:image|og:locale)"[^>]*>/g, '')
    )
    html.head.unshift(tags.join('\n'))
  })
})
