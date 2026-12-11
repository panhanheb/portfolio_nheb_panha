<template>
  <nav class="flex flex-col" aria-label="Documentation">
    <!-- $ find docs… (opens the search palette; the mobile bar has its own) -->
    <button
      v-if="search"
      type="button"
      class="group flex w-full items-center gap-2 border border-line bg-background px-3 py-2.5 text-left font-mono text-[13px] text-on-surface-variant transition-colors hover:border-on-surface-variant/40 hover:text-on-surface"
      aria-haspopup="dialog"
      @click="searchOpen = true"
    >
      <span class="text-primary" aria-hidden="true">$</span>
      <span class="min-w-0 flex-1 truncate">find docs…</span>
      <kbd class="docs-kbd">{{ shortcut }}</kbd>
    </button>

    <!-- Contents -->
    <div class="bracketed flex min-h-0 flex-1 flex-col border border-line bg-background" :class="search ? 'mt-4' : ''">
      <div class="flex items-center justify-between border-b border-line px-3 py-2">
        <span class="docs-label">// contents</span>
        <span v-if="index" class="docs-label tabular-nums">{{ topics.length }} · {{ pageCount }}</span>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto py-2">
        <div v-if="!index && !failed" class="space-y-2 px-3 py-1" aria-busy="true">
          <div v-for="n in 10" :key="n" class="h-6 animate-pulse bg-surface"></div>
        </div>
        <p v-else-if="failed" class="px-3 py-2 text-sm text-on-surface-variant">
          The docs couldn't be loaded.
          <button type="button" class="font-medium text-primary underline underline-offset-4" @click="loadIndex(true)">Try again</button>
        </p>
        <p v-else-if="!index?.sections.length" class="px-3 py-2 font-mono text-[12px] text-on-surface-variant">// no pages published yet</p>

        <div v-for="(section, si) in index?.sections ?? []" :key="section.name" :class="si ? 'mt-3' : ''">
          <!-- 01 ── GETTING STARTED -->
          <p class="flex items-center gap-2 px-3 pb-1.5 pt-1">
            <span class="docs-label text-on-surface">{{ pad(si + 1) }}</span>
            <span class="docs-label truncate">{{ section.name }}</span>
            <span class="min-w-[0.75rem] flex-1 border-t border-dashed border-line" aria-hidden="true"></span>
          </p>
          <ul>
            <li v-for="topic in section.topics" :key="topic.slug">
              <div
                class="group relative flex items-center transition-colors"
                :class="rowClass(topic.slug === currentTopic && topic.pages.length === 1)"
              >
                <NuxtLink
                  :to="`/${topic.slug}/${topic.pages[0]!.slug}`"
                  class="flex min-w-0 flex-1 items-baseline gap-2.5 py-1.5 pl-3 text-[13.5px]"
                  :class="topic.slug === currentTopic ? 'font-semibold text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
                  :aria-current="topic.slug === currentTopic && currentPage === topic.pages[0]!.slug ? 'page' : undefined"
                  @click="$emit('navigate')"
                >
                  <span class="w-8 shrink-0 font-mono text-[11px] font-medium tabular-nums" :class="topic.slug === currentTopic ? 'text-primary' : 'text-on-surface-variant/70'">{{ topicNumber(topic.slug) }}</span>
                  <span class="truncate">{{ topic.title }}</span>
                </NuxtLink>
                <button
                  v-if="topic.pages.length > 1"
                  type="button"
                  class="mr-1.5 flex h-6 w-6 shrink-0 items-center justify-center border border-transparent font-mono text-[13px] leading-none text-on-surface-variant transition-colors hover:border-line hover:text-on-surface"
                  :aria-expanded="isOpen(topic.slug)"
                  :aria-label="`${isOpen(topic.slug) ? 'Hide' : 'Show'} the pages of ${topic.title}`"
                  @click="toggle(topic.slug)"
                >{{ isOpen(topic.slug) ? '−' : '+' }}</button>
              </div>

              <!-- Pages of an open topic -->
              <ul v-if="isOpen(topic.slug) && topic.pages.length > 1" class="mb-1.5 ml-[1.45rem] border-l border-dashed border-line">
                <li v-for="(page, pi) in topic.pages" :key="page.slug">
                  <NuxtLink
                    :to="`/${topic.slug}/${page.slug}`"
                    class="relative flex items-baseline gap-2.5 py-1 pl-3.5 pr-3 text-[13px] transition-colors"
                    :class="[
                      rowClass(isCurrent(topic.slug, page.slug)),
                      isCurrent(topic.slug, page.slug) ? 'font-semibold text-on-surface' : 'text-on-surface-variant hover:text-on-surface',
                    ]"
                    :aria-current="isCurrent(topic.slug, page.slug) ? 'page' : undefined"
                    @click="$emit('navigate')"
                  >
                    <span class="shrink-0 font-mono text-[10.5px] tabular-nums" :class="isCurrent(topic.slug, page.slug) ? 'text-primary' : 'text-on-surface-variant/60'">{{ pad(pi + 1) }}</span>
                    <span class="truncate">{{ page.title }}</span>
                  </NuxtLink>
                </li>
              </ul>
            </li>
          </ul>
        </div>
      </div>

      <div class="flex items-center border-t border-line px-3 py-2">
        <a :href="portfolioHref" class="docs-label transition-colors hover:text-on-surface">← portfolio</a>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { pad, useDocs } from '~/composables/useDocs'

withDefaults(defineProps<{ search?: boolean }>(), { search: true })
defineEmits<{ navigate: [] }>()

const { index, failed, loadIndex, searchOpen, portfolioUrl, topics, pageCount, topicNumber } = useDocs()
const route = useRoute()
const currentTopic = computed(() => String(route.params.topic ?? ''))
const currentPage = computed(() => String(route.params.page ?? ''))
const isCurrent = (topic: string, page: string) => topic === currentTopic.value && page === currentPage.value

/** The current row: bold on a muted fill with an accent edge bar. */
const rowClass = (current: boolean) =>
  current ? 'bg-surface before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary' : 'hover:bg-surface/70'

// Topics opened with their +. The current topic is open unless its − closed it
// (until the next topic change).
const opened = ref(new Set<string>())
const closedCurrent = ref(false)
const isOpen = (slug: string) => (slug === currentTopic.value ? !closedCurrent.value : opened.value.has(slug))
const toggle = (slug: string) => {
  if (slug === currentTopic.value) {
    closedCurrent.value = !closedCurrent.value
    return
  }
  const next = new Set(opened.value)
  if (next.has(slug)) next.delete(slug)
  else next.add(slug)
  opened.value = next
}
watch(currentTopic, () => { closedCurrent.value = false })

const shortcut = ref('Ctrl K')
const portfolioHref = ref('/')
onMounted(() => {
  loadIndex()
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) shortcut.value = '⌘K'
  portfolioHref.value = portfolioUrl()
})
</script>
