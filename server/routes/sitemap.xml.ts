import { DEFAULT_LOCALE, LOCALES, SEO } from '#shared/locale'

/** One <url> per language, each listing every language version (hreflang) of the page. */
export default defineEventHandler(event => {
  const { origins } = getSiteLocale(event)
  const alternates = [
    ...LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${SEO[l].hreflang}" href="${origins[l]}/"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${origins[DEFAULT_LOCALE]}/"/>`
  ].join('\n')
  const urls = LOCALES.map(l => `  <url>\n    <loc>${origins[l]}/</loc>\n${alternates}\n  </url>`).join('\n')

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`
})
