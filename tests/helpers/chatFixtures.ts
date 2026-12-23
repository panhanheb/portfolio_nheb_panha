import {
  DEFAULT_CONTENT,
  DEFAULT_CONTENT_KM,
  DEFAULT_EXPERIENCES,
  clone,
  localizeSection,
  type SiteContent,
  type SiteSection,
} from '#shared/siteContent'
import type { ChatSources } from '../../server/utils/chatKnowledge'
import type { PublicRepo } from '../../server/utils/githubRepos'

/*
 * A portfolio for the chatbot tests: the site's built-in content (English and Khmer) and
 * experience, the built-in projects and articles, plus a few agent skills, docs pages and
 * GitHub repositories.
 */

export const contentKm = (): SiteContent => {
  const en = clone(DEFAULT_CONTENT)
  const out = { ...en } as SiteContent
  for (const key of Object.keys(en) as SiteSection[]) {
    const km = DEFAULT_CONTENT_KM[key]
    if (km) (out as any)[key] = localizeSection(key, en[key], km as any)
  }
  return out
}

export const PROJECTS: ChatSources['projects'] = [
  { title: 'RED ANT Express', category: 'E-Commerce', description: 'Customer shopping app for the RED ANT Express e-commerce platform: browse products, add them to the cart, check out and track orders through to delivery.', tags: ['Flutter', 'Dart'] },
  { title: 'RED ANT Merchant', category: 'Merchant App', description: 'Seller app for RED ANT Express that lets merchants manage their products and incoming orders, and prepare each order for delivery.', tags: ['Flutter', 'Dart'] },
  { title: 'RED ANT Driver', category: 'Delivery App', description: 'Driver app for RED ANT Express for accepting delivery jobs, picking up orders from merchants and updating each order through to drop-off.', tags: ['Flutter', 'Dart'], github_url: 'https://github.com/panhanheb/red-ant-driver' },
  { title: 'E-Shop Native', category: 'E-Commerce', description: 'Native mobile shopping app for Android and iOS covering product browsing, cart and checkout.', tags: ['Kotlin', 'Swift'], demo_url: 'https://eshop.example.com' },
]

export const POSTS: ChatSources['posts'] = [
  { title: 'Building Real-Time Mobile Apps with Flutter & Supabase', category: 'Mobile', summary: 'Realtime sync patterns for Flutter apps backed by Supabase.', published_at: '2026-03-01T00:00:00Z', tags: ['Flutter', 'Supabase'] },
  { title: 'Optimizing Nuxt 3 SSR & Glassmorphism Design Tokens', category: 'Web', summary: 'Server rendering and design tokens in Nuxt.', published_at: '2026-02-01T00:00:00Z', tags: ['Nuxt'] },
]

export const REPOS: PublicRepo[] = [
  { name: 'flutter_glass_widgets', description: 'Reusable glassmorphism widgets for Flutter apps.', url: 'https://github.com/panhanheb/flutter_glass_widgets', homepage: '', language: 'Dart', topics: ['flutter', 'widgets', 'package'], stars: 12, pushedAt: '2026-11-02T00:00:00Z', archived: false },
  { name: 'portfolio_nheb_panha', description: 'This portfolio: Nuxt 4 on Cloudflare Workers with Supabase.', url: 'https://github.com/panhanheb/portfolio_nheb_panha', homepage: 'https://nhebpanha.cyou', language: 'Vue', topics: ['nuxt', 'portfolio'], stars: 3, pushedAt: '2026-12-20T00:00:00Z', archived: false },
]

export const sources = (overrides: Partial<ChatSources> = {}): ChatSources => ({
  content: clone(DEFAULT_CONTENT),
  contentKm: contentKm(),
  experiences: clone(DEFAULT_EXPERIENCES),
  projects: clone(PROJECTS),
  posts: clone(POSTS),
  research: [],
  agentSkills: [
    { slug: 'nuxt-development', name: 'Nuxt development', description: 'Build and maintain Nuxt 4 apps with Vue 3 and TypeScript.', category: 'Web' },
    { slug: 'turnaround-chat-avatar', name: 'Turnaround chat avatar', description: 'An animated chat avatar that turns toward the cursor.', category: 'Animation' },
  ],
  docs: [{ title: 'Getting started', topicSlug: 'cli', pageSlug: 'getting-started', description: 'Install the panha-skills CLI.' }],
  repos: clone(REPOS),
  origins: {
    site: 'https://nhebpanha.cyou',
    en: 'https://nhebpanha.cyou',
    km: 'https://km.nhebpanha.cyou',
    skills: 'https://skill.nhebpanha.cyou',
    docs: 'https://doc.nhebpanha.cyou',
  },
  ...overrides,
})
