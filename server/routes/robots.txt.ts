import { docsOrigin, isDocsHost, isSkillsHost, skillsOrigin } from '#shared/locale'

/** robots.txt per domain, pointing at that domain's sitemap. */
export default defineEventHandler(event => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  const host = getRequestHost(event, { xForwardedHost: true })
  if (isSkillsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    return `User-Agent: *\nAllow: /\nDisallow: /dashboard\n\nSitemap: ${skillsOrigin({ host, protocol }, siteUrl || undefined)}/sitemap.xml\n`
  }
  if (isDocsHost(host)) {
    const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
    const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
    return `User-Agent: *\nAllow: /\n\nSitemap: ${docsOrigin({ host, protocol }, siteUrl || undefined)}/sitemap.xml\n`
  }
  const { origin } = getSiteLocale(event)
  return `User-Agent: *\nDisallow: /admin\n\nSitemap: ${origin}/sitemap.xml\n`
})
