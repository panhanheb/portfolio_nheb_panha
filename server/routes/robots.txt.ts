import { docsOrigin, isDocsHost, isSkillsHost, skillsOrigin } from '#shared/locale'

const crawlerRules = (...disallow: string[]) => ['*', 'Googlebot', 'Bingbot', 'OAI-SearchBot']
  .map(agent => [`User-agent: ${agent}`, 'Allow: /', ...disallow.map(path => `Disallow: ${path}`)].join('\n'))
  .join('\n\n')

/** Every request to it counts as an install, so crawlers following the Download link stay off it. */
const SKILL_DOWNLOAD = '/api/skills/*/download'

/** robots.txt per domain, pointing at that domain's sitemap. */
export default defineEventHandler(event => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  const host = getRequestHost(event, { xForwardedHost: true })
  if (isSkillsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    return `${crawlerRules('/dashboard', SKILL_DOWNLOAD)}\n\nSitemap: ${skillsOrigin({ host, protocol }, siteUrl || undefined)}/sitemap.xml\n`
  }
  if (isDocsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    return `${crawlerRules()}\n\nSitemap: ${docsOrigin({ host, protocol }, siteUrl || undefined)}/sitemap.xml\n`
  }
  const { origin } = getSiteLocale(event)
  return `${crawlerRules('/admin', SKILL_DOWNLOAD)}\n\nSitemap: ${origin}/sitemap.xml\n`
})
