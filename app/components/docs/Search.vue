<template>
  <Teleport to="body">
    <Transition name="docs-search">
      <div v-if="searchOpen" class="fixed inset-0 z-[130] flex items-start justify-center p-3 pt-[10vh] sm:p-6 sm:pt-[12vh]">
        <div class="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm" @click="close"></div>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search documentation"
          class="relative z-10 flex max-h-[76vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-background shadow-2xl"
          @keydown="onKey"
        >
          <div class="flex items-center gap-3 border-b border-line px-4">
            <span class="material-symbols-outlined text-[22px] text-on-surface-variant" aria-hidden="true">search</span>
            <input
              ref="input"
              v-model="query"
              type="search"
              class="h-14 min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-0"
              placeholder="Search documentation…"
              autocomplete="off"
              spellcheck="false"
              role="combobox"
              aria-controls="docs-search-results"
              :aria-expanded="items.length > 0"
              :aria-activedescendant="items.length ? `docs-result-${active}` : undefined"
              maxlength="100"
            />
            <kbd class="hidden rounded-md border border-line px-1.5 py-0.5 text-[11px] text-on-surface-variant sm:block">Esc</kbd>
            <button type="button" class="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface sm:hidden" aria-label="Close" @click="close">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
            </button>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto p-2">
            <p v-if="!query.trim()" class="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Topics</p>
            <p v-else-if="!items.length && !searching" class="px-3 py-10 text-center text-sm text-on-surface-variant">
              No pages match “{{ query.trim() }}”.
            </p>
            <p v-if="error" class="px-3 py-2 text-sm text-rose-600 dark:text-rose-400">Full-text search is unavailable right now; showing title matches.</p>

            <ul id="docs-search-results" role="listbox" aria-label="Results">
              <li v-for="(item, i) in items" :id="`docs-result-${i}`" :key="item.key" role="option" :aria-selected="i === active">
                <NuxtLink
                  :to="item.to"
                  class="flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors"
                  :class="i === active ? 'bg-primary/10' : 'hover:bg-surface'"
                  @mousemove="active = i"
                  @click="close"
                >
                  <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-background">
                    <DocsIcon :name="item.icon" size-class="text-[18px]" />
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-baseline gap-2">
                      <span class="truncate font-medium text-on-surface">{{ item.title }}</span>
                      <span class="shrink-0 text-xs text-on-surface-variant">{{ item.topicTitle }}</span>
                    </span>
                    <span v-if="item.snippet" class="mt-0.5 line-clamp-2 block text-sm text-on-surface-variant">
                      <template v-for="(part, k) in highlightParts(item.snippet)" :key="k">
                        <mark v-if="part.hit" class="rounded bg-primary/15 px-0.5 text-on-surface">{{ part.text }}</mark>
                        <template v-else>{{ part.text }}</template>
                      </template>
                    </span>
                  </span>
                  <span v-if="i === active" class="material-symbols-outlined mt-1.5 text-[18px] text-primary" aria-hidden="true">keyboard_return</span>
                </NuxtLink>
              </li>
            </ul>
            <div v-if="searching && !items.length" class="space-y-2 p-2" aria-busy="true">
              <div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-xl bg-surface"></div>
            </div>
          </div>

          <div class="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-xs text-on-surface-variant sm:flex">
            <span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> to move</span>
            <span><kbd class="kbd">Enter</kbd> to open</span>
            <span class="ml-auto">{{ pageCount }} pages in {{ topics.length }} topics</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { DocSearchResult } from '#shared/docs'
import { useDocs } from '~/composables/useDocs'

const { searchOpen, topics, pageCount, loadIndex, search } = useDocs()
const router = useRouter()

const input = ref<HTMLInputElement | null>(null)
const query = ref('')
const active = ref(0)
const remote = ref<DocSearchResult[]>([])
const searching = ref(false)
const error = ref(false)

interface Item { key: string; to: string; title: string; topicTitle: string; icon: string; snippet: string }

const words = computed(() => query.value.toLowerCase().split(/\s+/).filter(w => w.length >= 2))

/** Instant matches on titles from the index (also the fallback when the server search fails). */
const local = computed<Item[]>(() => {
  if (!query.value.trim()) {
    return topics.value.map(t => ({
      key: t.slug, to: `/${t.slug}/${t.pages[0]!.slug}`, title: t.title, topicTitle: t.section, icon: t.icon, snippet: t.description,
    }))
  }
  if (!words.value.length) return []
  return topics.value.flatMap(t => t.pages
    .filter(p => words.value.every(w => `${p.title} ${t.title} ${p.summary}`.toLowerCase().includes(w)))
    .map(p => ({ key: `${t.slug}/${p.slug}`, to: `/${t.slug}/${p.slug}`, title: p.title, topicTitle: t.title, icon: t.icon, snippet: p.summary })))
    .slice(0, 8)
})

const items = computed<Item[]>(() => {
  if (!query.value.trim()) return local.value
  const fromServer = remote.value.map(r => ({
    key: `${r.topic}/${r.page}`,
    to: `/${r.topic}/${r.page}${r.anchor ? `#${r.anchor}` : ''}`,
    title: r.title, topicTitle: r.topicTitle, icon: r.icon, snippet: r.snippet,
  }))
  const seen = new Set(fromServer.map(r => r.key))
  return [...fromServer, ...local.value.filter(l => !seen.has(l.key))]
})

/** Split a snippet into plain and matching parts (rendered as text, never as HTML). */
const highlightParts = (text: string) => {
  if (!words.value.length) return [{ text, hit: false }]
  const escaped = words.value.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(${escaped.join('|')})`, 'gi')
  return text.split(re).filter(Boolean).map(part => ({ text: part, hit: words.value.includes(part.toLowerCase()) }))
}

let timer: ReturnType<typeof setTimeout> | undefined
let request = 0
watch(query, (q) => {
  active.value = 0
  clearTimeout(timer)
  const text = q.trim()
  if (text.length < 2) {
    remote.value = []
    searching.value = false
    return
  }
  searching.value = true
  timer = setTimeout(async () => {
    const id = ++request
    try {
      const results = await search(text)
      if (id !== request) return
      remote.value = results
      error.value = false
    } catch {
      if (id !== request) return
      remote.value = []
      error.value = true
    } finally {
      if (id === request) searching.value = false
    }
  }, 180)
})

const close = () => { searchOpen.value = false }

const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') { e.preventDefault(); close(); return }
  if (!items.value.length) return
  if (e.key === 'ArrowDown') { e.preventDefault(); active.value = (active.value + 1) % items.value.length; scrollActive() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = (active.value - 1 + items.value.length) % items.value.length; scrollActive() }
  else if (e.key === 'Enter') {
    e.preventDefault()
    const item = items.value[active.value]
    if (item) { close(); router.push(item.to) }
  }
}

const scrollActive = () => nextTick(() => document.getElementById(`docs-result-${active.value}`)?.scrollIntoView({ block: 'nearest' }))

watch(searchOpen, async (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
  if (!open) return
  loadIndex()
  query.value = ''
  remote.value = []
  error.value = false
  active.value = 0
  await nextTick()
  input.value?.focus()
})

/** Ctrl K / ⌘ K anywhere, or "/" when not typing. */
const onGlobalKey = (e: KeyboardEvent) => {
  const typing = /^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName ?? '') || (e.target as HTMLElement)?.isContentEditable
  if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    searchOpen.value = !searchOpen.value
  } else if (e.key === '/' && !typing && !searchOpen.value) {
    e.preventDefault()
    searchOpen.value = true
  }
}
onMounted(() => window.addEventListener('keydown', onGlobalKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey)
  document.body.style.overflow = ''
  clearTimeout(timer)
})
</script>

<style scoped>
.kbd {
  @apply rounded border border-line px-1 py-px font-sans text-[10px];
}
.docs-search-enter-active,
.docs-search-leave-active {
  transition: opacity 0.15s ease;
}
.docs-search-enter-from,
.docs-search-leave-to {
  opacity: 0;
}
</style>
