<template>
  <div class="xl:grid xl:grid-cols-[minmax(0,1fr)_16.5rem] xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_18rem]">
    <article class="docs-panel relative min-w-0 overflow-hidden px-5 pb-8 pt-6 sm:px-8 sm:pt-7 lg:px-10">
      <!-- Lavender wash behind the header -->
      <div class="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/[0.07] to-transparent" aria-hidden="true"></div>

      <!-- Loading -->
      <div v-if="status === 'loading'" class="relative" aria-busy="true">
        <div class="h-4 w-56 animate-pulse rounded bg-surface"></div>
        <div class="mt-8 flex items-center gap-5">
          <div class="h-20 w-20 animate-pulse rounded-2xl bg-surface"></div>
          <div class="flex-1 space-y-3">
            <div class="h-9 w-1/2 animate-pulse rounded-lg bg-surface"></div>
            <div class="h-4 w-3/4 animate-pulse rounded bg-surface"></div>
          </div>
        </div>
        <div class="mt-12 space-y-3">
          <div v-for="n in 6" :key="n" class="h-4 animate-pulse rounded bg-surface" :style="{ width: `${92 - n * 7}%` }"></div>
        </div>
      </div>

      <!-- Not found / error -->
      <div v-else-if="status !== 'ready' || !detail" class="relative flex flex-col items-center py-20 text-center">
        <span class="material-symbols-outlined text-[44px] text-primary/70" aria-hidden="true">{{ status === 'missing' ? 'search_off' : 'cloud_off' }}</span>
        <h1 class="mt-4 text-2xl font-bold tracking-tight text-on-surface">{{ status === 'missing' ? 'Page not found' : 'This page could not be loaded' }}</h1>
        <p class="mt-2 max-w-md text-on-surface-variant">
          {{ status === 'missing' ? 'It may have been renamed or removed. Search the docs, or start from the home page.' : 'Check your connection and try again.' }}
        </p>
        <div class="mt-7 flex flex-wrap justify-center gap-3">
          <button v-if="status === 'error'" type="button" class="btn-secondary" @click="fetchPage">Try again</button>
          <button v-else type="button" class="btn-secondary" @click="searchOpen = true">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">search</span>Search
          </button>
          <NuxtLink to="/" class="btn-primary">Docs home</NuxtLink>
        </div>
      </div>

      <template v-else>
        <!-- Breadcrumb -->
        <nav class="relative" aria-label="Breadcrumb">
          <ol class="flex flex-wrap items-center gap-1.5 text-sm text-on-surface-variant">
            <li>
              <NuxtLink to="/" class="flex items-center transition-colors hover:text-primary" aria-label="Docs home">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">home</span>
              </NuxtLink>
            </li>
            <li aria-hidden="true" class="material-symbols-outlined text-[16px]">chevron_right</li>
            <li><NuxtLink to="/" class="transition-colors hover:text-primary">Docs</NuxtLink></li>
            <li aria-hidden="true" class="material-symbols-outlined text-[16px]">chevron_right</li>
            <li><NuxtLink :to="`/${detail.topic.slug}`" class="transition-colors hover:text-primary">{{ detail.topic.title }}</NuxtLink></li>
            <li aria-hidden="true" class="material-symbols-outlined text-[16px] text-primary">chevron_right</li>
            <li aria-current="page" class="font-medium text-on-surface">{{ detail.page.title }}</li>
          </ol>
        </nav>

        <!-- Header: the topic's overview gets the large one -->
        <!-- Sized by the column, not the viewport: the art only shows when the text keeps room to breathe -->
        <div v-if="detail.page.overview" class="@container">
        <header class="docs-in relative mt-6 grid items-center gap-6 @[48rem]:grid-cols-[minmax(0,1fr)_auto]">
          <div class="flex flex-col gap-5 @[30rem]:flex-row @[30rem]:items-center">
            <span class="flex h-20 w-20 shrink-0 items-center justify-center rounded-[1.4rem] bg-background shadow-lg shadow-primary/10 ring-1 ring-line">
              <DocsIcon :name="detail.topic.icon" size-class="text-[2.75rem] text-primary" />
            </span>
            <div class="min-w-0">
              <h1 class="text-4xl font-bold tracking-tight text-on-surface sm:text-[2.75rem]">{{ detail.topic.title }}</h1>
              <p class="mt-2 text-base leading-relaxed text-on-surface-variant sm:text-[17px]">{{ detail.topic.description || detail.page.summary }}</p>
              <ul v-if="detail.topic.tags.length" class="mt-4 flex flex-wrap gap-2" aria-label="Tags">
                <li v-for="tag in detail.topic.tags" :key="tag" class="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{{ tag }}</li>
              </ul>
            </div>
          </div>
          <img
            v-if="detail.topic.coverImage"
            :src="detail.topic.coverImage"
            alt=""
            class="hidden max-h-56 w-auto max-w-[22rem] rounded-2xl object-contain @[48rem]:block"
          />
          <DocsHeroArt v-else :icon="detail.topic.icon" class="hidden @[48rem]:block @[56rem]:mr-4" />
        </header>
        </div>
        <header v-else class="docs-in relative mt-6">
          <NuxtLink :to="`/${detail.topic.slug}`" class="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <DocsIcon :name="detail.topic.icon" size-class="text-[18px]" />{{ detail.topic.title }}
          </NuxtLink>
          <h1 class="mt-2 text-3xl font-bold tracking-tight text-on-surface sm:text-[2.4rem]">{{ detail.page.title }}</h1>
          <p v-if="detail.page.summary" class="mt-3 max-w-3xl text-base leading-relaxed text-on-surface-variant sm:text-[17px]">{{ detail.page.summary }}</p>
        </header>

        <!-- Body -->
        <div ref="proseEl" class="doc-prose docs-in relative mt-9" style="--d: 80ms" @click="onProseClick" v-html="detail.page.html"></div>

        <!-- Related docs and Next, when there is no right column -->
        <div v-if="detail.related.length" class="mt-12 xl:hidden">
          <h2 class="text-sm font-semibold uppercase tracking-wider text-on-surface-variant">Related docs</h2>
          <ul class="mt-3 grid gap-3 sm:grid-cols-3">
            <li v-for="r in detail.related" :key="r.slug">
              <NuxtLink :to="`/${r.slug}/${r.page}`" class="flex h-full items-start gap-3 rounded-2xl border border-line p-3.5 transition-colors hover:border-primary/40">
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface"><DocsIcon :name="r.icon" size-class="text-[22px]" /></span>
                <span class="min-w-0">
                  <span class="block font-semibold text-on-surface">{{ r.title }}</span>
                  <span class="line-clamp-2 text-xs text-on-surface-variant">{{ r.description }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
        </div>

        <!-- Previous / next -->
        <nav class="mt-12 grid gap-3 border-t border-line pt-8 sm:grid-cols-2" aria-label="Previous and next pages">
          <NuxtLink
            v-if="detail.prev"
            :to="`/${detail.prev.topic}/${detail.prev.page}`"
            class="group rounded-2xl border border-line p-4 transition-colors hover:border-primary/40"
          >
            <span class="flex items-center gap-1 text-xs text-on-surface-variant">
              <span class="material-symbols-outlined text-[16px] transition-transform group-hover:-translate-x-0.5" aria-hidden="true">arrow_back</span>Previous
            </span>
            <span class="mt-1 block font-semibold text-on-surface">{{ linkTitle(detail.prev) }}</span>
          </NuxtLink>
          <span v-else class="hidden sm:block"></span>
          <NuxtLink
            v-if="detail.next"
            :to="`/${detail.next.topic}/${detail.next.page}`"
            class="group rounded-2xl border border-line p-4 text-right transition-colors hover:border-primary/40"
          >
            <span class="flex items-center justify-end gap-1 text-xs text-on-surface-variant">
              Next<span class="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-0.5" aria-hidden="true">arrow_forward</span>
            </span>
            <span class="mt-1 block font-semibold text-on-surface">{{ linkTitle(detail.next) }}</span>
          </NuxtLink>
        </nav>
        <p v-if="updated" class="mt-6 text-xs text-on-surface-variant">Last updated {{ updated }}</p>
      </template>
    </article>

    <!-- Right column -->
    <aside v-if="status === 'ready' && detail" class="hidden xl:block">
      <div class="sticky top-[4.75rem] space-y-4">
        <div class="docs-panel max-h-[calc(100vh-13rem)] overflow-y-auto p-5">
          <template v-if="detail.page.toc.length">
            <h2 class="text-[17px] font-bold text-on-surface">On this page</h2>
            <ul class="mt-3 space-y-0.5 text-sm">
              <li v-for="h in detail.page.toc" :key="h.id">
                <a
                  :href="`#${h.id}`"
                  class="block rounded-r-lg border-l-[3px] py-1.5 pr-2 transition-colors"
                  :class="[
                    h.level === 3 ? 'pl-7 text-[13px]' : 'pl-4',
                    activeId === h.id ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface',
                  ]"
                  :aria-current="activeId === h.id ? 'location' : undefined"
                  @click.prevent="goTo(h.id)"
                >{{ h.text }}</a>
              </li>
            </ul>
          </template>

          <template v-if="detail.related.length">
            <h2 class="text-[17px] font-bold text-on-surface" :class="detail.page.toc.length ? 'mt-6 border-t border-line pt-5' : ''">Related docs</h2>
            <ul class="mt-3 space-y-1">
              <li v-for="r in detail.related" :key="r.slug">
                <NuxtLink :to="`/${r.slug}/${r.page}`" class="-mx-2 flex items-start gap-3 rounded-xl p-2 transition-colors hover:bg-primary/[0.06]">
                  <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-background shadow-sm ring-1 ring-line">
                    <DocsIcon :name="r.icon" size-class="text-[24px]" />
                  </span>
                  <span class="min-w-0 pt-0.5">
                    <span class="block font-semibold text-on-surface">{{ r.title }}</span>
                    <span class="line-clamp-2 text-xs leading-snug text-on-surface-variant">{{ r.description }}</span>
                  </span>
                </NuxtLink>
              </li>
            </ul>
          </template>
        </div>

        <NuxtLink
          v-if="detail.next"
          :to="`/${detail.next.topic}/${detail.next.page}`"
          class="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-violet-400 p-5 text-white shadow-lg shadow-primary/30 transition-transform hover:-translate-y-0.5 dark:text-zinc-950"
        >
          <span class="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rotate-12 rounded-3xl bg-white/15" aria-hidden="true"></span>
          <span class="relative min-w-0 flex-1">
            <span class="block text-sm opacity-90">Next</span>
            <span class="block font-semibold leading-snug">{{ linkTitle(detail.next) }}</span>
          </span>
          <span class="material-symbols-outlined relative text-[22px] transition-transform group-hover:translate-x-0.5" aria-hidden="true">arrow_forward</span>
        </NuxtLink>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { DocLink, DocPageDetail } from '#shared/docs'
import { DOCS_SEO } from '#shared/docs'
import { useDocs } from '~/composables/useDocs'
import { writeClipboard } from '~/composables/useClipboard'

definePageMeta({ layout: 'docs' })

const route = useRoute()
const router = useRouter()
const { getPage, searchOpen } = useDocs()

const topicSlug = computed(() => String(route.params.topic ?? ''))
const pageSlug = computed(() => String(route.params.page ?? ''))
const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const detail = ref<DocPageDetail | null>(null)

/** "Flutter: Installation" for links into another topic, "Installation" within one. */
const linkTitle = (l: DocLink) =>
  detail.value && l.topic !== detail.value.topic.slug && l.title !== l.topicTitle ? `${l.topicTitle}: ${l.title}` : l.title

const updated = computed(() => {
  const at = detail.value?.page.updatedAt
  return at ? new Date(at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : ''
})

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
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  history.replaceState(history.state, '', `#${id}`)
  activeId.value = id
}

// Links, anchors and Copy buttons live in the v-html, so their clicks are handled here.
const onProseClick = async (e: MouseEvent) => {
  const target = e.target as HTMLElement
  const copy = target.closest<HTMLButtonElement>('.code-copy')
  if (copy) {
    const code = copy.closest('.code-block')?.querySelector('code')?.textContent ?? ''
    if (await writeClipboard(code)) {
      const icon = copy.querySelector('.material-symbols-outlined')
      copy.classList.add('is-copied')
      copy.setAttribute('aria-label', 'Copied')
      if (icon) icon.textContent = 'check'
      setTimeout(() => {
        copy.classList.remove('is-copied')
        copy.setAttribute('aria-label', 'Copy code')
        if (icon) icon.textContent = 'content_copy'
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

/* ---------------------------- Active heading ---------------------------- */

const activeId = ref('')
let headings: HTMLElement[] = []

const updateActive = () => {
  let current = headings[0]?.id ?? ''
  for (const h of headings) {
    if (h.getBoundingClientRect().top <= 140) current = h.id
    else break
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && headings.length) {
    current = headings[headings.length - 1]!.id
  }
  if (activeId.value !== current) activeId.value = current
}

let ticking = false
const onScroll = () => {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    updateActive()
  })
}

const afterRender = () => {
  const ids = new Set(detail.value?.page.toc.map(h => h.id) ?? [])
  headings = [...(proseEl.value?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? [])].filter(h => ids.has(h.id))
  // Opened with a #section (from search or a link): go there once the page is rendered.
  const hash = decodeURIComponent(window.location.hash.slice(1))
  if (hash && document.getElementById(hash)) document.getElementById(hash)!.scrollIntoView({ block: 'start' })
  updateActive()
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<style>
.docs-in {
  animation: docsIn 0.45s ease both;
  animation-delay: var(--d, 0ms);
}
@keyframes docsIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .docs-in {
    animation: none;
  }
}
</style>
