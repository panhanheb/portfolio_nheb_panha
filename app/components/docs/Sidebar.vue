<template>
  <nav class="flex h-full flex-col" aria-label="Documentation">
    <!-- Brand -->
    <NuxtLink to="/" class="flex items-center gap-3 rounded-2xl px-1 py-1" @click="$emit('navigate')">
      <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
        <span class="material-symbols-outlined text-[28px]" aria-hidden="true">menu_book</span>
      </span>
      <span class="min-w-0 leading-tight">
        <span class="block text-[17px] font-bold tracking-tight text-on-surface">Panha Docs</span>
        <span class="block truncate text-xs text-on-surface-variant">Personal Developer Documentation</span>
      </span>
    </NuxtLink>

    <!-- Search -->
    <button
      type="button"
      class="mt-5 flex w-full items-center gap-2.5 rounded-xl border border-line bg-background px-3 py-2.5 text-left text-sm text-on-surface-variant shadow-sm transition-colors hover:border-primary/40"
      aria-haspopup="dialog"
      @click="searchOpen = true"
    >
      <span class="material-symbols-outlined text-[20px]" aria-hidden="true">search</span>
      <span class="min-w-0 flex-1 truncate">Search documentation…</span>
      <kbd class="rounded-md border border-primary/15 bg-primary/10 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-primary">{{ shortcut }}</kbd>
    </button>

    <!-- Sections -->
    <div class="-mx-2 mt-4 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
      <div v-if="!index && !failed" class="space-y-3 pt-2" aria-busy="true">
        <div v-for="n in 8" :key="n" class="h-8 animate-pulse rounded-lg bg-surface"></div>
      </div>
      <p v-else-if="failed" class="pt-2 text-sm text-on-surface-variant">
        The docs couldn't be loaded.
        <button type="button" class="font-medium text-primary hover:underline" @click="loadIndex(true)">Try again</button>
      </p>

      <div v-for="(section, si) in index?.sections ?? []" :key="section.name" :class="si ? 'mt-3 border-t border-line pt-3' : ''">
        <p class="flex items-center gap-1.5 px-1 pb-1.5 pt-1 text-[15px] font-bold text-on-surface">
          <span class="material-symbols-outlined text-[16px] text-primary/70" aria-hidden="true">keyboard_double_arrow_right</span>
          {{ section.name }}
        </p>
        <ul class="space-y-0.5">
          <li v-for="topic in section.topics" :key="topic.slug">
            <div
              class="group flex items-center rounded-xl transition-colors"
              :class="topic.slug === currentTopic
                ? 'bg-gradient-to-r from-primary to-primary/70 text-white shadow-md shadow-primary/25 dark:text-zinc-950'
                : 'text-on-surface hover:bg-primary/[0.06]'"
            >
              <NuxtLink
                :to="`/${topic.slug}/${topic.pages[0]!.slug}`"
                class="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2 pl-3 text-[15px]"
                :class="topic.slug === currentTopic ? 'font-semibold' : 'font-medium'"
                :aria-current="topic.slug === currentTopic && currentPage === topic.pages[0]!.slug ? 'page' : undefined"
                @click="$emit('navigate')"
              >
                <span
                  class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  :class="topic.slug === currentTopic ? 'bg-white/90 text-primary' : 'text-on-surface-variant'"
                >
                  <DocsIcon :name="topic.icon" size-class="text-[19px]" />
                </span>
                <span class="truncate">{{ topic.title }}</span>
              </NuxtLink>
              <button
                v-if="topic.pages.length > 1"
                type="button"
                class="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors"
                :class="topic.slug === currentTopic ? 'hover:bg-white/15' : 'text-on-surface-variant hover:bg-primary/10 hover:text-on-surface'"
                :aria-expanded="isOpen(topic.slug)"
                :aria-label="`${isOpen(topic.slug) ? 'Hide' : 'Show'} the pages of ${topic.title}`"
                @click="toggle(topic.slug)"
              >
                <span class="material-symbols-outlined text-[20px] transition-transform duration-200" :class="isOpen(topic.slug) ? 'rotate-90' : ''" aria-hidden="true">chevron_right</span>
              </button>
              <span v-else class="mr-1 h-8 w-8"></span>
            </div>

            <!-- Pages of the open topic -->
            <ul v-if="isOpen(topic.slug) && topic.pages.length > 1" class="mb-1 ml-[1.6rem] mt-1 space-y-0.5 border-l border-line pl-3">
              <li v-for="page in topic.pages" :key="page.slug">
                <NuxtLink
                  :to="`/${topic.slug}/${page.slug}`"
                  class="-ml-[13px] block border-l-2 py-1.5 pl-3 text-sm transition-colors"
                  :class="topic.slug === currentTopic && page.slug === currentPage
                    ? 'border-primary font-semibold text-primary'
                    : 'border-transparent text-on-surface-variant hover:border-line hover:text-on-surface'"
                  :aria-current="topic.slug === currentTopic && page.slug === currentPage ? 'page' : undefined"
                  @click="$emit('navigate')"
                >
                  {{ page.title }}
                </NuxtLink>
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </div>

    <div class="mt-2 flex items-center justify-between border-t border-line pt-3 text-xs text-on-surface-variant">
      <a :href="portfolioHref" class="inline-flex items-center gap-1 hover:text-primary">
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>Portfolio
      </a>
      <span v-if="index?.source === 'bundled'" title="Shown from the repository until docs are published in /admin">Bundled docs</span>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useDocs } from '~/composables/useDocs'

defineEmits<{ navigate: [] }>()

const { index, failed, loadIndex, searchOpen, portfolioUrl } = useDocs()
const route = useRoute()
const currentTopic = computed(() => String(route.params.topic ?? ''))
const currentPage = computed(() => String(route.params.page ?? ''))

// Topics opened with their chevron. The current topic is open unless its chevron closed it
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
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) shortcut.value = '⌘ K'
  portfolioHref.value = portfolioUrl()
})
</script>
