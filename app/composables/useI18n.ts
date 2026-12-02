import { computed } from 'vue'
import { messages, LOCALES, type Locale } from '~/i18n/messages'

const STORAGE_KEY = 'locale'

/**
 * Tiny i18n: English / Khmer.
 *   const { t, locale, setLocale } = useI18n()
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

  const applyToDocument = (loc: Locale) => {
    if (typeof document === 'undefined') return
    document.documentElement.lang = loc
  }

  const setLocale = (loc: Locale) => {
    if (!LOCALES.includes(loc)) return
    locale.value = loc
    applyToDocument(loc)
    try { localStorage.setItem(STORAGE_KEY, loc) } catch { /* ignore */ }
  }

  const toggleLocale = () => setLocale(locale.value === 'en' ? 'km' : 'en')

  /** Read the saved choice (or the browser's language) once on startup. */
  const initLocale = () => {
    let saved: string | null = null
    try { saved = localStorage.getItem(STORAGE_KEY) } catch { /* ignore */ }
    const fromBrowser = navigator.language?.toLowerCase().startsWith('km') ? 'km' : 'en'
    setLocale((LOCALES as readonly string[]).includes(saved ?? '') ? (saved as Locale) : fromBrowser)
  }

  const isKhmer = computed(() => locale.value === 'km')

  return { locale, isKhmer, t, setLocale, toggleLocale, initLocale }
}
