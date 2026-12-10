/**
 * Language is chosen by domain, so each language has its own crawlable URL:
 *   example.com     -> English (default)
 *   km.example.com  -> Khmer
 * Shared by the server (HTML head, sitemap, robots) and the browser (language switch).
 */
export const LOCALES = ['en', 'km'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

/** Subdomain prefix for each non-default language. */
const PREFIX: Partial<Record<Locale, string>> = { km: 'km.' }

/** Per-language SEO text, and the og:locale / hreflang codes. */
export const SEO: Record<Locale, { title: string; description: string; ogLocale: string; hreflang: string }> = {
  en: {
    title: 'Nheb Panha — Flutter & Full-Stack Developer',
    description:
      'Portfolio of Nheb Panha, a Flutter and full-stack developer in Phnom Penh, Cambodia, building mobile apps and web platforms with Flutter, Nuxt, Laravel and Supabase.',
    ogLocale: 'en_US',
    hreflang: 'en'
  },
  km: {
    title: 'Nheb Panha — អ្នកអភិវឌ្ឍន៍ Flutter និង Full-Stack',
    description:
      'ផលប័ត្ររបស់ Nheb Panha អ្នកអភិវឌ្ឍន៍ Flutter និង Full-Stack នៅភ្នំពេញ កម្ពុជា ដែលបង្កើតកម្មវិធីទូរស័ព្ទ និងប្រព័ន្ធគេហទំព័រដោយប្រើ Flutter, Nuxt, Laravel និង Supabase។',
    ogLocale: 'km_KH',
    hreflang: 'km'
  }
}

const stripPort = (host: string) => host.replace(/:\d+$/, '')

/** "km.example.com" -> "km", anything else -> "en". */
export const localeFromHost = (host: string): Locale => {
  const h = stripPort(host.toLowerCase())
  for (const loc of LOCALES) {
    const prefix = PREFIX[loc]
    if (prefix && h.startsWith(prefix)) return loc
  }
  return DEFAULT_LOCALE
}

/**
 * The agent-skills site is a second site on its own subdomain: skill.example.com
 * (English only). Same app and Worker; the router serves different pages there
 * (app/router.options.ts).
 */
export const SKILLS_PREFIX = 'skill.'

/** "skill.example.com" (any port) -> true. */
export const isSkillsHost = (host: string): boolean => stripPort(host.toLowerCase()).startsWith(SKILLS_PREFIX)

/** "km.example.com:3000" or "skill.example.com:3000" -> "example.com:3000" (the default-language host). */
export const baseHost = (host: string): string => {
  let lower = host.toLowerCase()
  if (isSkillsHost(lower)) lower = lower.slice(SKILLS_PREFIX.length)
  const prefix = PREFIX[localeFromHost(lower)]
  return prefix ? lower.slice(prefix.length) : lower
}

/** Origin of the agent-skills site ("https://skill.example.com"), from any host of the site. */
export const skillsOrigin = (current: { host: string; protocol: string }, siteUrl?: string): string => {
  if (siteUrl) {
    const u = new URL(siteUrl)
    return `${u.protocol}//${SKILLS_PREFIX}${baseHost(u.host)}`
  }
  return `${current.protocol}//${SKILLS_PREFIX}${baseHost(current.host)}`
}

/** Host serving `locale`, given any host of the site. */
export const hostForLocale = (host: string, locale: Locale): string => (PREFIX[locale] ?? '') + baseHost(host)

/**
 * Origin ("https://km.example.com") serving `locale`.
 * `siteUrl` (NUXT_PUBLIC_SITE_URL, e.g. "https://example.com") pins the canonical domain;
 * without it the current request's host and protocol are used.
 */
export const originForLocale = (locale: Locale, current: { host: string; protocol: string }, siteUrl?: string): string => {
  if (siteUrl) {
    const u = new URL(siteUrl)
    return `${u.protocol}//${hostForLocale(u.host, locale)}`
  }
  return `${current.protocol}//${hostForLocale(current.host, locale)}`
}
