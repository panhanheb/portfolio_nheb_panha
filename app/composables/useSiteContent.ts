import { computed } from 'vue'
import { useSupabase } from '~/composables/useSupabase'
import { useI18n } from '~/composables/useI18n'

/* ---------------------------------------------------------------------------
 * Editable website content.
 * Each section is one JSON document in the Supabase `site_content` table (key -> value).
 * Khmer translations live in rows keyed "<section>:km" and only hold the text fields.
 * The built-in defaults show until a section is saved from /admin, so the site
 * always works, even without Supabase.
 * ------------------------------------------------------------------------- */

import {
  DEFAULT_CONTENT,
  DEFAULT_CONTENT_KM,
  DEFAULT_EXPERIENCES,
  clone,
  localizeSection,
  mergeSection,
  pickTranslatable,
  type SiteContent,
  type SiteSection,
  type Experience
} from '#shared/siteContent'

export * from '#shared/siteContent'

let loading: Promise<void> | null = null

type KmContent = { [K in SiteSection]?: Partial<SiteContent[K]> }

export const useSiteContent = () => {
  const { getClient } = useSupabase()
  const { locale } = useI18n()

  /** English (base) content: every field. */
  const baseContent = useState<SiteContent>('site-content', () => clone(DEFAULT_CONTENT))
  /** Khmer text overrides per section (saved ones win over the built-in Khmer defaults). */
  const kmContent = useState<KmContent>('site-content-km', () => clone(DEFAULT_CONTENT_KM))
  const experiences = useState<Experience[]>('site-experiences', () => clone(DEFAULT_EXPERIENCES))

  /** What the site shows: English, with Khmer text laid over it when Khmer is selected. */
  const content = computed<SiteContent>(() => {
    if (locale.value !== 'km') return baseContent.value
    const out = { ...baseContent.value } as SiteContent
    for (const key of Object.keys(out) as SiteSection[]) {
      const km = kmContent.value[key]
      if (km) (out as any)[key] = localizeSection(key, baseContent.value[key], km as any)
    }
    return out
  })

  /** Load everything once per page view (all sections share one request). */
  const load = (force = false) => {
    if (loading && !force) return loading
    loading = (async () => {
      const client = getClient()
      if (!client) return
      try {
        const [{ data: rows }, { data: exp }] = await Promise.all([
          client.from('site_content').select('key, value'),
          client.from('experiences').select('*').order('sort_order', { ascending: true })
        ])
        if (rows?.length) {
          const next = clone(DEFAULT_CONTENT)
          const nextKm: KmContent = clone(DEFAULT_CONTENT_KM)
          for (const row of rows) {
            const [section, lang] = String(row.key).split(':') as [SiteSection, string | undefined]
            if (!(section in next)) continue
            if (lang === 'km') (nextKm as any)[section] = { ...(nextKm[section] ?? {}), ...pickTranslatable(section, row.value) }
            else if (!lang) (next as any)[section] = mergeSection(section, row.value)
          }
          baseContent.value = next
          kmContent.value = nextKm
        }
        if (exp?.length) {
          experiences.value = exp.map((e: any) => ({
            ...e,
            highlights: Array.isArray(e.highlights) ? e.highlights : [],
            tech_stack: Array.isArray(e.tech_stack) ? e.tech_stack : []
          }))
        }
      } catch {
        /* keep defaults */
      }
    })()
    return loading
  }

  return { content, baseContent, kmContent, experiences, load, mergeSection }
}
