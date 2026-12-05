import { computed } from 'vue'
import { messages, type Locale } from '~/i18n/messages'
import { localeFromHost, originForLocale } from '#shared/locale'

/**
 * Tiny i18n: English / Khmer. The language comes from the domain
 * (example.com = English, km.example.com = Khmer), so every language has its own URL for SEO.
 *   const { t, locale, switchLocale } = useI18n()
 *   t('nav.about')                    -> "About" / "អំពីខ្ញុំ"
 *   t('hero.portrait', { name })      -> fills {name}
 */
export const useI18n = () => {
  const locale = useState<Locale>('locale', () => 'en')

  const t = (key: string, params?: Record<string, string | number>): string => {
    const lookup = (loc: Locale) =>
      key.split('.').reduce<any>((obj, part) => (obj == null ? undefined : obj[part]), messages[loc])
    let text = lookup(locale.value)
    if (typeof text !== 'string') text = lookup('en') // fall back to English
    if (typeof text !== 'string') return key
    if (params) for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v))
    return text
  }

  /** URL of the current page in another language (same path and #section). */
  const localeUrl = (loc: Locale): string => {
    const { siteUrl } = useRuntimeConfig().public
    const { host, protocol, pathname, search, hash } = window.location
    return originForLocale(loc, { host, protocol }, siteUrl || undefined) + pathname + search + hash
  }

  /** Go to the other language's domain. */
  const switchLocale = (loc: Locale) => {
    if (loc === locale.value) return
    window.location.assign(localeUrl(loc))
  }

  const toggleLocale = () => switchLocale(locale.value === 'en' ? 'km' : 'en')

  /** Read the language from the domain once on startup. */
  const initLocale = () => {
    locale.value = localeFromHost(window.location.host)
    document.documentElement.lang = locale.value
  }

  const isKhmer = computed(() => locale.value === 'km')

  return { locale, isKhmer, t, localeUrl, switchLocale, toggleLocale, initLocale }
}
