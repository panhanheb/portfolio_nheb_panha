<template>
  <div class="xl:grid xl:grid-cols-[minmax(0,1fr)_15rem] xl:gap-12">
    <article class="mx-auto w-full min-w-0 max-w-5xl">
      <!-- Loading -->
      <div v-if="status === 'loading'" aria-busy="true">
        <div class="h-9 border-y border-dashed border-line"></div>
        <div class="mt-10 h-3 w-40 animate-pulse bg-surface"></div>
        <div class="mt-4 h-10 w-2/3 animate-pulse bg-surface"></div>
        <div class="mt-4 h-4 w-3/4 animate-pulse bg-surface"></div>
        <div class="mt-12 space-y-3">
          <div v-for="n in 6" :key="n" class="h-4 animate-pulse bg-surface" :style="{ width: `${92 - n * 7}%` }"></div>
        </div>
      </div>

      <!-- Not found / error -->
      <div v-else-if="status !== 'ready' || !detail" class="bracketed mt-4 border border-line px-6 py-16 text-center">
        <p class="docs-label">// {{ status === 'missing' ? 'error 404' : 'error' }}</p>
        <h1 class="mt-3 text-3xl font-semibold tracking-tight text-on-surface">{{ status === 'missing' ? 'Page not found' : 'This page could not be loaded' }}</h1>
        <p class="mx-auto mt-3 max-w-md text-on-surface-variant">
          {{ status === 'missing' ? 'It may have been renamed or removed. Search the docs, or start from the overview.' : 'Check your connection and try again.' }}
        </p>
        <div class="mt-7 flex flex-wrap justify-center gap-3">
          <button v-if="status === 'error'" type="button" class="btn-secondary !rounded-none" @click="fetchPage">Try again</button>
          <button v-else type="button" class="btn-secondary !rounded-none font-mono" @click="searchOpen = true">
            <span class="text-primary" aria-hidden="true">$</span> find docs
          </button>
          <NuxtLink to="/" class="btn-primary !rounded-none">Docs overview</NuxtLink>
        </div>
      </div>

      <template v-else>
        <!-- docs / flutter / installation · 4 min read · rev · edit -->
        <div class="flex flex-wrap items-center gap-x-5 gap-y-1 border-y border-dashed border-line py-2">
          <nav aria-label="Breadcrumb" class="min-w-0">
            <ol class="docs-label flex flex-wrap items-center gap-1.5 normal-case">
              <li><NuxtLink to="/" class="transition-colors hover:text-on-surface">docs</NuxtLink></li>
              <li aria-hidden="true">/</li>
              <li><NuxtLink :to="`/${detail.topic.slug}`" class="transition-colors hover:text-on-surface">{{ detail.topic.slug }}</NuxtLink></li>
              <template v-if="!detail.page.overview">
                <li aria-hidden="true">/</li>
                <li aria-current="page" class="text-on-surface">{{ detail.page.slug }}</li>
              </template>
            </ol>
          </nav>
          <p class="docs-label flex flex-wrap items-center gap-x-4 gap-y-1 sm:ml-auto">
            <span>{{ detail.page.minutes }} min read</span>
            <span v-if="rev">rev <time :datetime="detail.page.updatedAt!">{{ rev }}</time></span>
            <a v-if="editUrl" :href="editUrl" target="_blank" rel="noopener" class="transition-colors hover:text-on-surface">edit ↗</a>
          </p>
        </div>

        <!-- Header -->
        <header class="docs-in mt-9">
          <p class="docs-label">// {{ label }}</p>
          <div class="mt-4 flex items-start gap-5">
            <span v-if="detail.page.overview" class="bracketed mt-1 hidden h-16 w-16 shrink-0 items-center justify-center border border-line bg-surface sm:flex">
              <DocsIcon :name="detail.topic.icon" size-class="text-[2rem] text-on-surface" />
            </span>
            <div class="min-w-0">
              <h1 class="text-4xl font-semibold tracking-tight text-on-surface sm:text-5xl">{{ detail.page.overview ? detail.topic.title : detail.page.title }}</h1>
              <p v-if="lead" class="mt-4 max-w-3xl text-base leading-relaxed text-on-surface-variant sm:text-lg">{{ lead }}</p>
            </div>
          </div>
          <ul v-if="detail.page.overview && detail.topic.tags.length" class="mt-6 flex flex-wrap gap-2" aria-label="Tags">
            <li v-for="tag in detail.topic.tags" :key="tag" class="border border-line px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">#{{ tag.toLowerCase().replace(/\s+/g, '-') }}</li>
          </ul>
          <figure v-if="detail.page.overview && detail.topic.coverImage" class="bracketed mt-8 border border-line bg-surface p-3">
            <img :src="detail.topic.coverImage" alt="" class="mx-auto max-h-72 w-auto object-contain" />
          </figure>
        </header>

        <!-- Body -->
        <div ref="proseEl" class="doc-prose docs-in mt-12" style="--d: 80ms" @click="onProseClick" v-html="detail.page.html"></div>

        <!-- Related docs, when there is no right column -->
        <section v-if="detail.related.length" class="mt-14 xl:hidden" aria-labelledby="related-inline">
          <h2 id="related-inline" class="docs-label">// related</h2>
          <ul class="mt-3 grid border-l border-t border-line sm:grid-cols-3">
            <li v-for="r in detail.related" :key="r.slug" class="border-b border-r border-line bg-background">
              <NuxtLink :to="`/${r.slug}/${r.page}`" class="bracketed bracketed-hover flex h-full items-start gap-3 p-4 transition-colors hover:bg-surface">
                <DocsIcon :name="r.icon" size-class="mt-0.5 text-[22px] text-on-surface" />
                <span class="min-w-0">
                  <span class="block font-semibold text-on-surface">{{ r.title }}</span>
                  <span class="line-clamp-2 text-xs text-on-surface-variant">{{ r.description }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- ← previous / next → -->
        <nav class="bracketed mt-14 grid gap-px border border-line bg-line sm:grid-cols-2" aria-label="Previous and next pages">
          <NuxtLink v-if="detail.prev" :to="`/${detail.prev.topic}/${detail.prev.page}`" class="group bg-background p-5 transition-colors hover:bg-surface">
            <span class="docs-label transition-colors group-hover:text-on-surface">← previous</span>
            <span class="mt-2 block font-semibold text-on-surface">{{ linkTitle(detail.prev) }}</span>
          </NuxtLink>
          <span v-else class="docs-label flex items-center bg-background p-5">// start of the docs</span>
          <NuxtLink v-if="detail.next" :to="`/${detail.next.topic}/${detail.next.page}`" class="group bg-background p-5 text-right transition-colors hover:bg-surface">
            <span class="docs-label transition-colors group-hover:text-on-surface">next →</span>
            <span class="mt-2 block font-semibold text-on-surface">{{ linkTitle(detail.next) }}</span>
          </NuxtLink>
          <span v-else class="docs-label flex items-center justify-end bg-background p-5">// end of the docs</span>
        </nav>
      </template>
    </article>

    <!-- Right rail -->
    <aside v-if="status === 'ready' && detail" class="hidden xl:block">
      <div class="sticky top-[5.5rem] space-y-6">
        <DocsToc v-if="detail.page.toc.length" :toc="detail.page.toc" :active-id="activeId" :progress="progress" @go="goTo" />

        <div v-if="detail.related.length" class="bracketed border border-line bg-background">
          <p class="docs-label border-b border-line px-3 py-2">// related</p>
          <ul class="py-1">
            <li v-for="r in detail.related" :key="r.slug">
              <NuxtLink :to="`/${r.slug}/${r.page}`" class="flex items-center gap-2.5 px-3 py-2 text-[13px] text-on-surface-variant transition-colors hover:bg-surface hover:text-on-surface">
                <DocsIcon :name="r.icon" size-class="text-[18px] text-on-surface" />
                <span class="min-w-0 flex-1 truncate">{{ r.title }}</span>
                <span class="font-mono text-[11px]" aria-hidden="true">→</span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { DocLink, DocPageDetail } from '#shared/docs'
import { DOCS_SEO, DOCS_SOURCE_URL } from '#shared/docs'
import { pad, useDocs } from '~/composables/useDocs'
import { writeClipboard } from '~/composables/useClipboard'

definePageMeta({ layout: 'docs' })

const route = useRoute()
const router = useRouter()
const { getPage, searchOpen, index, findTopic, topicNumber } = useDocs()

const topicSlug = computed(() => String(route.params.topic ?? ''))
const pageSlug = computed(() => String(route.params.page ?? ''))
const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const detail = ref<DocPageDetail | null>(null)

/** "Flutter: Installation" for links into another topic, "Installation" within one. */
const linkTitle = (l: DocLink) =>
  detail.value && l.topic !== detail.value.topic.slug && l.title !== l.topicTitle ? `${l.topicTitle}: ${l.title}` : l.title

/** "02.1 · Flutter · overview" or "02.1 · Flutter · page 03 of 06". */
const label = computed(() => {
  const d = detail.value
  if (!d) return ''
  const number = topicNumber(d.topic.slug)
  const pages = findTopic(d.topic.slug)?.pages ?? []
  const at = pages.findIndex(p => p.slug === d.page.slug)
  const where = d.page.overview ? 'overview' : at >= 0 ? `page ${pad(at + 1)} of ${pad(pages.length)}` : ''
  return [number, d.topic.title, where].filter(Boolean).join(' · ')
})
const lead = computed(() => (detail.value?.page.overview ? detail.value.topic.description || detail.value.page.summary : detail.value?.page.summary) ?? '')
const rev = computed(() => detail.value?.page.updatedAt?.slice(0, 10) ?? '')
/** While pages come from content/docs, "edit" opens the file on GitHub. */
const editUrl = computed(() =>
  detail.value && index.value?.source === 'bundled' ? `${DOCS_SOURCE_URL}/${detail.value.topic.slug}/${detail.value.page.slug}.md` : '',
)

useHead({
  title: () => {
    const d = detail.value
    if (!d) return status.value === 'missing' ? `Page not found · ${DOCS_SEO.suffix}` : DOCS_SEO.suffix
    return `${d.page.overview ? d.topic.title : `${d.page.title} - ${d.topic.title}`} · ${DOCS_SEO.suffix}`
  },
  meta: [{ name: 'description', content: () => detail.value?.page.summary || detail.value?.topic.description || DOCS_SEO.description }],
})

let request = 0
const fetchPage = async () => {
  const id = ++request
  status.value = 'loading'
  try {
    const data = await getPage(topicSlug.value, pageSlug.value)
    if (id !== request) return
    detail.value = data
    status.value = 'ready'
    await nextTick()
    afterRender()
  } catch (e: any) {
    if (id !== request) return
    detail.value = null
    status.value = e?.statusCode === 404 || e?.response?.status === 404 ? 'missing' : 'error'
  }
}

watch([topicSlug, pageSlug], () => {
  window.scrollTo({ top: 0 })
  fetchPage()
})
fetchPage()

// A search result for a section of the page already open: only the #hash changes.
watch(() => route.hash, (hash) => {
  if (status.value === 'ready' && hash) goTo(decodeURIComponent(hash.slice(1)))
})

/* ------------------------------ Page body ------------------------------ */

const proseEl = ref<HTMLElement | null>(null)

const goTo = (id: string) => {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(history.state, '', `#${id}`)
  activeId.value = id
}

// Links, anchors and copy cells live in the v-html, so their clicks are handled here.
const onProseClick = async (e: MouseEvent) => {
  const target = e.target as HTMLElement
  const copy = target.closest<HTMLButtonElement>('.code-copy')
  if (copy) {
    const code = copy.closest('.code-block')?.querySelector('code')?.textContent ?? ''
    if (await writeClipboard(code)) {
      copy.classList.add('is-copied')
      copy.textContent = 'copied'
      copy.setAttribute('aria-label', 'Copied')
      setTimeout(() => {
        copy.classList.remove('is-copied')
        copy.textContent = 'copy'
        copy.setAttribute('aria-label', 'Copy code')
      }, 1600)
    }
    return
  }
  const link = target.closest<HTMLAnchorElement>('a')
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const href = link.getAttribute('href') ?? ''
  if (href.startsWith('#')) {
    e.preventDefault()
    goTo(decodeURIComponent(href.slice(1)))
  } else if (link.hasAttribute('data-doc-link')) {
    // Between docs pages: stay in the app.
    e.preventDefault()
    router.push(href)
  }
}

/* ----------------------- Active heading, read progress ----------------------- */

const activeId = ref('')
const progress = ref(0)
let headings: HTMLElement[] = []

const update = () => {
  let current = headings[0]?.id ?? ''
  for (const h of headings) {
    if (h.getBoundingClientRect().top <= 140) current = h.id
    else break
  }
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
  if (atEnd && headings.length) current = headings[headings.length - 1]!.id
  if (activeId.value !== current) activeId.value = current

  // How much of the article has scrolled past the bottom of the screen.
  const rect = proseEl.value?.getBoundingClientRect()
  if (rect) {
    const read = rect.height > 0 ? (window.innerHeight - rect.top) / rect.height : 0
    progress.value = atEnd ? 100 : Math.min(100, Math.max(0, read * 100))
  }
}

let ticking = false
const onScroll = () => {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    update()
  })
}

const afterRender = () => {
  const ids = new Set(detail.value?.page.toc.map(h => h.id) ?? [])
  headings = [...(proseEl.value?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? [])].filter(h => ids.has(h.id))
  // Opened with a #section (from search or a link): go there once the page is rendered.
  const hash = decodeURIComponent(window.location.hash.slice(1))
  if (hash && document.getElementById(hash)) document.getElementById(hash)!.scrollIntoView({ block: 'start' })
  update()
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
})
</script>
