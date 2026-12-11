import { DEFAULT_LOCALE, LOCALES, SEO, docsOrigin, isDocsHost, isSkillsHost, skillsOrigin } from '#shared/locale'

const xml = (urls: string) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`

/**
 * Portfolio: one <url> per language, each listing every language version (hreflang) of the page.
 * Skills site (skill.example.com): home, categories, each listed skill and each tag page.
 * Docs site (doc.example.com): home and every page.
 */
export default defineEventHandler(async event => {
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  const host = getRequestHost(event, { xForwardedHost: true })

  if (isSkillsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    const origin = skillsOrigin({ host, protocol }, siteUrl || undefined)
    const registry = await loadRegistry(event)
    const listed = registry.skills.filter(s => s.listed)
    const urls: { path: string; lastmod?: string | null }[] = [
      { path: '/' },
      ...(registry.categories.length ? [{ path: '/categories' }] : []),
      { path: '/docs' },
      { path: '/about' },
      ...listed.map(s => ({ path: `/${s.summary.slug}`, lastmod: s.summary.updatedAt })),
      ...listTags(registry.skills).map(t => ({ path: `/tags/${t.slug}` }))
    ]
    return xml(urls.map(u =>
      `  <url>\n    <loc>${origin}${u.path}</loc>\n${u.lastmod ? `    <lastmod>${u.lastmod.slice(0, 10)}</lastmod>\n` : ''}  </url>`
    ).join('\n'))
  }

  if (isDocsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    const origin = docsOrigin({ host, protocol }, siteUrl || undefined)
    const index = docsIndex(await loadDocs(event))
    const urls: { path: string; lastmod?: string | null }[] = [
      { path: '/' },
      ...index.sections.flatMap(s => s.topics.flatMap(t => t.pages.map(p => ({ path: `/${t.slug}/${p.slug}`, lastmod: p.updatedAt }))))
    ]
    return xml(urls.map(u =>
      `  <url>\n    <loc>${origin}${u.path}</loc>\n${u.lastmod ? `    <lastmod>${u.lastmod.slice(0, 10)}</lastmod>\n` : ''}  </url>`
    ).join('\n'))
  }

  const { origins } = getSiteLocale(event)
  const alternates = [
    ...LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${SEO[l].hreflang}" href="${origins[l]}/"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${origins[DEFAULT_LOCALE]}/"/>`
  ].join('\n')
  return xml(LOCALES.map(l => `  <url>\n    <loc>${origins[l]}/</loc>\n${alternates}\n  </url>`).join('\n'))
})
