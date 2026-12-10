import type { RouterConfig } from '@nuxt/schema'
import type { RouteRecordRaw } from 'vue-router'
import { isSkillsHost, skillsOrigin } from '#shared/locale'

const SKILL_PAGES = new Set(['skills', 'skills-slug'])

/**
 * One app, two sites, chosen by domain:
 *   example.com, km.example.com  -> the portfolio (pages/index.vue, pages/admin.vue)
 *   skill.example.com            -> the agent-skills site (pages/skills/*, served at / and /:slug)
 * The app is client-rendered (ssr: false), so the host is known when the router is built.
 */
export default <RouterConfig>{
  routes: (routes) => {
    if (!import.meta.client) return routes
    const { host, protocol } = window.location

    if (isSkillsHost(host)) {
      const skillRoutes = routes
        .filter(r => SKILL_PAGES.has(String(r.name)))
        .map(r => ({ ...r, path: r.name === 'skills' ? '/' : '/:slug()' }) as RouteRecordRaw)
      return [...skillRoutes, { path: '/:rest(.*)*', redirect: '/' }]
    }

    // On the portfolio domains, /skills/... moves to the skills subdomain.
    return [
      ...routes.filter(r => !SKILL_PAGES.has(String(r.name))),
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
