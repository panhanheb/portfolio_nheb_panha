/** robots.txt per domain, pointing at that domain's sitemap. */
export default defineEventHandler(event => {
  const { origin } = getSiteLocale(event)
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return `User-Agent: *\nDisallow: /admin\n\nSitemap: ${origin}/sitemap.xml\n`
})
