import { DEFAULT_LOCALE, LOCALES, SEO, isSkillsHost, skillsOrigin } from '#shared/locale'

const xml = (urls: string) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`

/**
 * Portfolio: one <url> per language, each listing every language version (hreflang) of the page.
 * Skills site (skill.example.com): its home page plus one <url> per skill.
 */
export default defineEventHandler(async event => {
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  const host = getRequestHost(event, { xForwardedHost: true })

  if (isSkillsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    const origin = skillsOrigin({ host, protocol }, siteUrl || undefined)
    const skills = await loadAgentSkills()
    const paths = ['/', ...skills.map(s => `/${s.summary.slug}`)]
    return xml(paths.map(p => `  <url>\n    <loc>${origin}${p}</loc>\n  </url>`).join('\n'))
  }

  const { origins } = getSiteLocale(event)
  const alternates = [
    ...LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${SEO[l].hreflang}" href="${origins[l]}/"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${origins[DEFAULT_LOCALE]}/"/>`
  ].join('\n')
  return xml(LOCALES.map(l => `  <url>\n    <loc>${origins[l]}/</loc>\n${alternates}\n  </url>`).join('\n'))
})
