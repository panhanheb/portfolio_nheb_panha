import { computed } from 'vue'
import type { DocPageDetail, DocSearchResult, DocTopicSummary, DocsIndex } from '#shared/docs'
import { docsOrigin, isDocsHost, originForLocale } from '#shared/locale'

/*
 * The docs site's data (doc.example.com, pages/docs/**): the sidebar index (loaded once and
 * shared), pages (cached for the visit) and search. Also builds links between the sites.
 */

let indexRequest: Promise<DocsIndex | null> | null = null
const pageCache = new Map<string, Promise<DocPageDetail>>()

export const useDocs = () => {
  const index = useState<DocsIndex | null>('docs-index', () => null)
  const failed = useState<boolean>('docs-index-failed', () => false)
  /** The search dialog (sidebar box, Ctrl K, the mobile search button). */
  const searchOpen = useState<boolean>('docs-search-open', () => false)

  const loadIndex = (force = false): Promise<DocsIndex | null> => {
    if (index.value && !force) return Promise.resolve(index.value)
    if (!indexRequest || force) {
      indexRequest = $fetch<DocsIndex>('/api/docs')
        .then((data) => {
          index.value = data
          failed.value = false
          return data
        })
        .catch(() => {
          failed.value = true
          indexRequest = null
          return null
        })
    }
    return indexRequest
  }

  const topics = computed<DocTopicSummary[]>(() => index.value?.sections.flatMap(s => s.topics) ?? [])
  const findTopic = (slug: string) => topics.value.find(t => t.slug === slug) ?? null
  const pageCount = computed(() => topics.value.reduce((n, t) => n + t.pages.length, 0))

  /** Manual numbering: sections 01, 02...; topics 02.1, 02.2... in sidebar order. */
  const numbers = computed(() => {
    const map = new Map<string, string>()
    index.value?.sections.forEach((s, si) => s.topics.forEach((t, ti) => map.set(t.slug, `${pad(si + 1)}.${ti + 1}`)))
    return map
  })
  const topicNumber = (slug: string) => numbers.value.get(slug) ?? ''

  /** One page; kept for the visit, so going back and forth is instant. */
  const getPage = (topic: string, page: string): Promise<DocPageDetail> => {
    const key = `${topic}/${page}`
    let request = pageCache.get(key)
    if (!request) {
      request = $fetch<DocPageDetail>(`/api/docs/${encodeURIComponent(topic)}/${encodeURIComponent(page)}`)
      request.catch(() => pageCache.delete(key))
      pageCache.set(key, request)
    }
    return request
  }

  const search = async (q: string): Promise<DocSearchResult[]> =>
    (await $fetch<{ results: DocSearchResult[] }>('/api/docs/search', { query: { q } })).results

  const onDocsSite = () => import.meta.client && isDocsHost(window.location.host)

  /** Link to a page of the docs site, from any site. Call in the browser. */
  const docsUrl = (path = '/'): string => {
    if (onDocsSite()) return path
    const { siteUrl } = useRuntimeConfig().public
    return docsOrigin(window.location, siteUrl || undefined) + path
  }

  /** The portfolio's home page (English), optionally at a section: portfolioUrl('#contact'). */
  const portfolioUrl = (hash = ''): string => {
    const { siteUrl } = useRuntimeConfig().public
    return `${originForLocale('en', window.location, siteUrl || undefined)}/${hash}`
  }

  return { index, failed, searchOpen, loadIndex, topics, findTopic, pageCount, topicNumber, getPage, search, onDocsSite, docsUrl, portfolioUrl }
}

/** 1 -> "01" (section and page numbers). */
export const pad = (n: number) => String(n).padStart(2, '0')
