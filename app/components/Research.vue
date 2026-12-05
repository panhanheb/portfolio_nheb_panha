<template>
  <section v-if="items.length" id="research" class="section section-alt">
    <div class="container-page">
      <SectionHeading :eyebrow="t('research.eyebrow')" :title="t('research.title')" :lead="t('research.lead')" />

      <!-- Filters + arrows -->
      <div class="mt-10 flex flex-wrap items-center justify-between gap-4">
        <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t('research.filter')">
          <button
            v-for="cat in categories"
            :key="cat"
            class="rounded-lg px-4 py-2 text-sm font-medium transition-colors"
            :class="selected === cat ? 'bg-on-surface text-background' : 'text-on-surface-variant hover:bg-background hover:text-on-surface'"
            :aria-pressed="selected === cat"
            @click="selectCategory(cat)"
          >
            {{ cat === ALL ? t('research.all') : cat }}
          </button>
        </div>

        <div class="flex items-center gap-1">
          <button class="arrow-btn" :disabled="atStart" :aria-label="t('research.prev')" @click="scrollBy(-1)">
            <span class="material-symbols-outlined text-[22px]">arrow_back</span>
          </button>
          <button class="arrow-btn" :disabled="atEnd" :aria-label="t('research.next')" @click="scrollBy(1)">
            <span class="material-symbols-outlined text-[22px]">arrow_forward</span>
          </button>
        </div>
      </div>

      <!-- Card rail -->
      <div
        ref="rail"
        class="rail -mx-5 mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8"
        @scroll.passive="updateArrows"
      >
        <article
          v-for="(item, index) in visible"
          :key="item.id"
          v-reveal="Math.min(index, 4) * 80"
          class="research-card group relative flex w-[85%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-line bg-background sm:w-[22rem] lg:w-[23.5rem]"
        >
          <img v-if="item.cover_image" :src="item.cover_image" :alt="titleOf(item)" loading="lazy" class="aspect-[16/8] w-full border-b border-line object-cover" />

          <div class="flex flex-1 flex-col p-6 sm:p-7">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-md px-2 py-0.5 text-xs font-semibold" :class="tagClass(item.category)">{{ item.category }}</span>
              <span v-if="item.status && item.status !== 'Published'" class="rounded-md border border-line px-2 py-0.5 text-xs font-medium text-on-surface-variant">
                {{ statusLabel(item.status) }}
              </span>
            </div>

            <h3 class="mt-4 text-[1.35rem] font-bold leading-snug tracking-tight text-on-surface">
              <a
                v-if="item.link"
                :href="item.link"
                target="_blank"
                rel="noopener noreferrer"
                class="after:absolute after:inset-0 after:content-[''] focus:outline-none"
              >{{ titleOf(item) }}</a>
              <template v-else>{{ titleOf(item) }}</template>
            </h3>

            <p v-if="summaryOf(item)" class="mt-3 line-clamp-4 text-sm leading-relaxed text-on-surface-variant">{{ summaryOf(item) }}</p>

            <!-- Authors + venue pinned to the bottom, like a citation -->
            <div class="mt-auto flex items-end justify-between gap-3 border-t border-line pt-5" :class="summaryOf(item) ? 'mt-8' : 'mt-16'">
              <div class="min-w-0 text-sm leading-relaxed text-on-surface-variant">
                <p v-if="item.authors" class="truncate">{{ item.authors }}</p>
                <p class="truncate">{{ [item.venue, item.year].filter(Boolean).join(' · ') }}</p>
              </div>
              <span
                v-if="item.link"
                aria-hidden="true"
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-on-surface-variant transition-colors duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-white dark:group-hover:text-zinc-950"
              >
                <span class="material-symbols-outlined text-[18px]">arrow_outward</span>
              </span>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useSupabase } from '~/composables/useSupabase'
import { useI18n } from '~/composables/useI18n'

interface ResearchItem {
  id: string
  title: string
  title_km?: string | null
  summary?: string | null
  summary_km?: string | null
  category: string
  authors?: string | null
  venue?: string | null
  year?: string | null
  status?: string | null
  link?: string | null
  cover_image?: string | null
  featured?: boolean
  sort_order?: number
}

const ALL = '__all__'

const { getClient } = useSupabase()
const { t, locale } = useI18n()

const items = ref<ResearchItem[]>([])
const selected = ref(ALL)
const rail = ref<HTMLElement | null>(null)
const atStart = ref(true)
const atEnd = ref(false)

const categories = computed(() => [ALL, ...new Set(items.value.map(i => i.category).filter(Boolean))])
const visible = computed(() => selected.value === ALL ? items.value : items.value.filter(i => i.category === selected.value))

// Khmer text when chosen and available, otherwise English.
const titleOf = (i: ResearchItem) => (locale.value === 'km' && i.title_km?.trim()) || i.title
const summaryOf = (i: ResearchItem) => (locale.value === 'km' && i.summary_km?.trim()) || i.summary || ''
const statusLabel = (s: string) => {
  const key = `research.status.${s}`
  const label = t(key)
  return label === key ? s : label
}

// Each category gets its own tag colour (stable order).
const palette = [
  'bg-cyan-400 text-cyan-950',
  'bg-indigo-400 text-indigo-950',
  'bg-pink-500 text-white',
  'bg-amber-400 text-amber-950',
  'bg-emerald-400 text-emerald-950',
  'bg-sky-400 text-sky-950',
  'bg-violet-400 text-violet-950'
]
const tagClass = (category: string) => {
  const idx = categories.value.indexOf(category) - 1
  return palette[(idx < 0 ? 0 : idx) % palette.length]
}

/* ------------------------------ Rail scrolling ------------------------------ */
const updateArrows = () => {
  const el = rail.value
  if (!el) return
  atStart.value = el.scrollLeft <= 4
  atEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
}
const scrollBy = (dir: -1 | 1) => {
  const el = rail.value
  if (!el) return
  const card = el.querySelector<HTMLElement>('.research-card')
  const step = card ? card.offsetWidth + 20 : el.clientWidth * 0.8
  el.scrollBy({ left: dir * step, behavior: 'smooth' })
}
const selectCategory = async (cat: string) => {
  selected.value = cat
  await nextTick()
  rail.value?.scrollTo({ left: 0, behavior: 'smooth' })
  updateArrows()
}

const load = async () => {
  const client = getClient()
  if (!client) return
  try {
    const { data, error } = await client.from('research').select('*').order('sort_order', { ascending: true })
    if (error || !data) return
    items.value = (data as ResearchItem[]).filter(i => i.featured !== false)
    await nextTick()
    updateArrows()
  } catch { /* table not created yet: section stays hidden */ }
}

onMounted(() => {
  load()
  window.addEventListener('resize', updateArrows, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('resize', updateArrows))
</script>

<style scoped>
/* Hide the scrollbar; the arrows and swipe/trackpad do the scrolling. */
.rail {
  scrollbar-width: none;
  scroll-padding-inline: 1.25rem;
}
.rail::-webkit-scrollbar {
  display: none;
}
@media (min-width: 640px) {
  .rail { scroll-padding-inline: 2rem; }
}

.research-card {
  min-height: 24rem;
  transition:
    opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.3s ease,
    box-shadow 0.3s ease;
}
.research-card:hover {
  border-color: rgb(var(--accent-rgb) / 0.4);
  box-shadow: 0 14px 34px -18px rgb(var(--accent-rgb) / 0.4);
}

.arrow-btn {
  display: flex;
  height: 2.75rem;
  width: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  color: rgb(var(--text-rgb));
  transition: background-color 0.2s, color 0.2s, opacity 0.2s;
}
.arrow-btn:hover:not(:disabled) {
  background: rgb(var(--bg-rgb));
}
.arrow-btn:disabled {
  opacity: 0.25;
  cursor: default;
}
</style>
