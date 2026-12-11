import type { RouterConfig } from '@nuxt/schema'
import type { RouteRecordRaw } from 'vue-router'
import { isSkillsHost, originForLocale, skillsOrigin } from '#shared/locale'

/** pages/skills/** (the skills site): /skills, /skills/:slug, /skills/categories, /skills/search, /skills/tags/:tag. */
const isSkillsPage = (r: RouteRecordRaw) => r.path === '/skills' || r.path.startsWith('/skills/')

/**
 * One app, two sites, chosen by domain:
 *   example.com, km.example.com  -> the portfolio (pages/index.vue, pages/admin.vue)
 *   skill.example.com            -> the skills site (pages/skills/**, with "/skills" taken off the paths:
 *                                   /, /:slug, /categories, /search, /tags/:tag)
 * The app is client-rendered (ssr: false), so the host is known when the router is built.
 */
export default <RouterConfig>{
  routes: (routes) => {
    if (!import.meta.client) return routes
    const { host, protocol } = window.location

    if (isSkillsHost(host)) {
      const skillRoutes = routes
        .filter(isSkillsPage)
        .map(r => ({ ...r, path: r.path.slice('/skills'.length) || '/' }) as RouteRecordRaw)
      return [
        ...skillRoutes,
        // Skills are managed in the portfolio's admin (Skills tab).
        {
          path: '/admin',
          component: { render: () => null },
          beforeEnter: () => {
            const { siteUrl } = useRuntimeConfig().public
            window.location.replace(`${originForLocale('en', { host, protocol }, siteUrl || undefined)}/admin#skills`)
            return new Promise<never>(() => {})
          }
        },
        { path: '/:rest(.*)*', redirect: '/' }
      ]
    }

    // On the portfolio domains, /skills/... moves to the skills subdomain.
    return [
      ...routes.filter(r => !isSkillsPage(r)),
      {
        path: '/skills/:rest(.*)*',
        component: { render: () => null },
        beforeEnter: (to) => {
          const { siteUrl } = useRuntimeConfig().public
          const rest = Array.isArray(to.params.rest) ? to.params.rest.join('/') : to.params.rest || ''
          window.location.replace(`${skillsOrigin({ host, protocol }, siteUrl || undefined)}/${rest}`)
          // Never settle: the browser is leaving the page anyway.
          return new Promise<never>(() => {})
        }
      }
    ]
  }
}
