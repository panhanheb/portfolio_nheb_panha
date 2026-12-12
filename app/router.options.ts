import type { RouterConfig } from '@nuxt/schema'
import type { RouteRecordRaw } from 'vue-router'
import { docsOrigin, isDocsHost, isSkillsHost, originForLocale, skillsOrigin } from '#shared/locale'

/** pages/skills/** (the skills site): /skills, /skills/:slug, /skills/search, /skills/docs, /skills/about, /skills/dashboard. */
const isSkillsPage = (r: RouteRecordRaw) => r.path === '/skills' || r.path.startsWith('/skills/')
/** pages/docs/** (the docs site): /docs, /docs/:topic, /docs/:topic/:page. */
const isDocsPage = (r: RouteRecordRaw) => r.path === '/docs' || r.path.startsWith('/docs/')

/** "/skills/:slug()" -> "/:slug()" when the site's pages live under `prefix`. */
const unprefixed = (routes: RouteRecordRaw[], prefix: string) =>
  routes.map(r => ({ ...r, path: r.path.slice(prefix.length) || '/' }) as RouteRecordRaw)

/** A route that sends the browser to another origin (another site of this app). */
const leaveTo = (path: string, url: (rest: string) => string): RouteRecordRaw => ({
  path,
  component: { render: () => null },
  beforeEnter: (to) => {
    const rest = Array.isArray(to.params.rest) ? to.params.rest.join('/') : (to.params.rest as string | undefined) || ''
    window.location.replace(url(rest))
    // Never settle: the browser is leaving the page anyway.
    return new Promise<never>(() => {})
  }
})

/**
 * One app, three sites, chosen by domain:
 *   example.com, km.example.com  -> the portfolio (pages/index.vue, pages/admin.vue)
 *   skill.example.com            -> the skills site (pages/skills/**, with "/skills" taken off the paths:
 *                                   /, /:slug, /search, /docs, /about, /dashboard)
 *   doc.example.com              -> the docs site (pages/docs/**, with "/docs" taken off the paths:
 *                                   /, /:topic, /:topic/:page)
 * The app is client-rendered (ssr: false), so the host is known when the router is built.
 */
export default <RouterConfig>{
  routes: (routes) => {
    if (!import.meta.client) return routes
    const { host, protocol } = window.location
    const siteUrl = () => useRuntimeConfig().public.siteUrl || undefined
    // Both subdomain sites are managed in the portfolio's admin.
    const adminTab = (tab: string) => leaveTo('/admin', () => `${originForLocale('en', { host, protocol }, siteUrl())}/admin#${tab}`)

    if (isSkillsHost(host)) {
      return [
        ...unprefixed(routes.filter(isSkillsPage), '/skills'),
        adminTab('skills'),
        // Retired pages (categories and tag browsing): old links go to the list, or to a search for the tag.
        { path: '/categories', redirect: { path: '/', hash: '' } },
        { path: '/tags/:tag', redirect: to => ({ path: '/search', query: { q: String(to.params.tag).replace(/-/g, ' ') } }) },
        { path: '/:rest(.*)*', redirect: '/' }
      ]
    }

    if (isDocsHost(host)) {
      // Unknown paths are handled by pages/docs/[...rest].vue (a "not found" page with the sidebar).
      return [...unprefixed(routes.filter(isDocsPage), '/docs'), adminTab('docs')]
    }

    // On the portfolio domains, /skills/... and /docs/... move to their subdomains.
    return [
      ...routes.filter(r => !isSkillsPage(r) && !isDocsPage(r)),
      leaveTo('/skills/:rest(.*)*', rest => `${skillsOrigin({ host, protocol }, siteUrl())}/${rest}`),
      leaveTo('/docs/:rest(.*)*', rest => `${docsOrigin({ host, protocol }, siteUrl())}/${rest}`)
    ]
  }
}
