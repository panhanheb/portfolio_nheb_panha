<template>
  <div>
    <SkillsPageHeader eyebrow="Search" title="Search skills" lead="Search titles, tags, categories and the full text of every skill.">
      <form role="search" @submit.prevent="runNow">
        <label for="search-q" class="sr-only">Search skills</label>
        <div class="relative">
          <span class="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant" aria-hidden="true">search</span>
          <input
            id="search-q"
            ref="inputEl"
            v-model="q"
            type="search"
            autocomplete="off"
            spellcheck="false"
            placeholder="e.g. dark mode, avatar, nuxt"
            class="input !h-12 !rounded-xl !pl-11 !pr-4 !text-[15px] shadow-sm"
            @keydown.esc="q = ''"
          />
        </div>
      </form>
    </SkillsPageHeader>

    <section class="pb-20 md:pb-28">
      <div class="container-page">
        <!-- Filters -->
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <p class="text-sm text-on-surface-variant" aria-live="polite">
            <template v-if="loading">Searching…</template>
            <template v-else-if="results">
              {{ total }} {{ total === 1 ? 'skill' : 'skills' }}<template v-if="q.trim()"> for “{{ q.trim() }}”</template>
            </template>
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <span v-if="tag" class="inline-flex items-center gap-1 rounded-full bg-primary/10 py-1 pl-3 pr-1 text-sm font-medium text-primary">
              Tag: {{ tagName }}
              <button type="button" class="flex h-6 w-6 items-center justify-center rounded-full hover:bg-primary/15" :aria-label="`Remove the tag filter ${tagName}`" @click="tag = ''">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              </button>
            </span>
            <label for="search-category" class="sr-only">Category</label>
            <select id="search-category" v-model="category" class="input !w-auto !py-2 !pr-9 text-sm">
              <option value="">All categories</option>
              <option v-for="c in categories ?? []" :key="c.slug" :value="c.slug">{{ c.name }} ({{ c.count }})</option>
            </select>
            <label for="search-sort" class="sr-only">Sort by</label>
            <select id="search-sort" v-model="sort" class="input !w-auto !py-2 !pr-9 text-sm">
              <option value="featured">{{ q.trim() ? 'Best match' : 'Featured' }}</option>
              <option value="popular">Most installed</option>
              <option value="updated">Recently updated</option>
              <option value="name">Name</option>
            </select>
            <label class="inline-flex cursor-pointer select-none items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-on-surface-variant">
              <input v-model="installable" type="checkbox" class="h-4 w-4 rounded border-line text-primary focus:ring-primary/30" />
              CLI only
            </label>
          </div>
        </div>

        <!-- Results -->
        <div v-if="loading && !results" class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-64 animate-pulse bg-surface"></div>
        </div>
        <template v-else-if="results?.length">
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" :class="{ 'opacity-60 transition-opacity': loading }">
            <AgentSkillCard
              v-for="(s, i) in results"
              :key="s.slug"
              v-reveal="Math.min(i, 5) * 70"
              v-tilt
              :skill="s"
              :href="`/${s.slug}`"
              show-stats
            >
              <template #action>
                <RegistryFavoriteButton :slug="s.slug" :label="s.title" compact />
              </template>
            </AgentSkillCard>
          </div>
          <RegistryPagination v-model:page="page" class="mt-10" :total="total" :page-size="PAGE_SIZE" label="Search result pages" />
        </template>
        <div v-else-if="results" class="card mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span class="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">{{ failed ? 'cloud_off' : 'search_off' }}</span>
          <p class="mt-3 font-medium text-on-surface">{{ failed ? 'Search is unavailable right now.' : 'No skills match.' }}</p>
          <p class="mt-1 text-sm text-on-surface-variant">{{ failed ? 'Try again in a moment.' : 'Try fewer or different words, or another filter.' }}</p>
          <button v-if="q || tag || category" type="button" class="btn-secondary mt-5" @click="clearAll">Clear the search</button>
        </div>

        <!-- Popular tags -->
        <section v-if="tags?.length" class="mt-16" aria-labelledby="popular-tags">
          <h2 id="popular-tags" class="text-sm font-semibold uppercase tracking-wider text-on-surface-variant">Popular tags</h2>
          <ul class="mt-4 flex flex-wrap gap-2">
            <li v-for="t in tags.slice(0, 24)" :key="t.slug">
              <button
                type="button"
                class="chip !rounded-full !px-3 !py-1.5 !text-sm transition-colors hover:!border-primary/40 hover:text-primary"
                :class="t.slug === tag ? '!border-primary/50 !bg-primary/10 text-primary' : '!bg-background'"
                :aria-pressed="t.slug === tag"
                @click="tag = t.slug === tag ? '' : t.slug"
              >
                {{ t.name }} <span class="text-on-surface-variant/70">{{ t.count }}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { SKILLS_SEO, SKILL_SORTS, type SkillSort, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })
useHead({
  title: `Search skills · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'Search the agent skills by keyword, category or tag.' }]
})

const route = useRoute()
const router = useRouter()
const { searchPage, categories, tags, loadCategories } = useAgentSkills()
const PAGE_SIZE = 12

const param = (v: unknown) => (typeof v === 'string' ? v : '')
const sortParam = (v: unknown): SkillSort => ((SKILL_SORTS as readonly string[]).includes(param(v)) ? (param(v) as SkillSort) : 'featured')
const pageParam = (v: unknown) => Math.max(1, Math.min(10_000, Number.parseInt(param(v), 10) || 1))
const q = ref(param(route.query.q))
const category = ref(param(route.query.category))
const tag = ref(param(route.query.tag))
const sort = ref<SkillSort>(sortParam(route.query.sort))
const installable = ref(param(route.query.installable) === '1')
const page = ref(pageParam(route.query.page))
const results = ref<SkillSummary[] | null>(null)
const total = ref(0)
const loading = ref(false)
const failed = ref(false)
const inputEl = ref<HTMLInputElement | null>(null)

const tagName = computed(() => tags.value?.find(t => t.slug === tag.value)?.name ?? tag.value)

let request = 0
const run = async () => {
  const id = ++request
  loading.value = true
  failed.value = false
  // Keep the search in the address bar, so it can be shared and survives a reload.
  const state = {
    q: q.value.trim(),
    category: category.value,
    tag: tag.value,
    sort: sort.value === 'featured' ? '' : sort.value,
    installable: installable.value ? '1' : '',
    page: page.value > 1 ? String(page.value) : '',
  }
  router.replace({ query: Object.fromEntries(Object.entries(state).filter(([, v]) => v)) })
  try {
    const res = await searchPage({ q: state.q, category: category.value, tag: tag.value, sort: sort.value, installable: installable.value }, page.value, PAGE_SIZE)
    if (id !== request) return
    // Past the last page (results changed since the link was made): go to the last one.
    const last = Math.max(1, Math.ceil(res.total / PAGE_SIZE))
    if (page.value > last) {
      page.value = last
      return
    }
    results.value = res.items
    total.value = res.total
  } catch {
    if (id === request) {
      failed.value = true
      results.value = []
      total.value = 0
    }
  } finally {
    if (id === request) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
const runSoon = () => {
  clearTimeout(timer)
  timer = setTimeout(run, 250)
}
const runNow = () => {
  clearTimeout(timer)
  inputEl.value?.blur()
  run()
}

// A new search starts at page 1; changing page keeps the search.
watch(q, () => {
  if (page.value !== 1) page.value = 1
  else runSoon()
})
watch([category, tag, sort, installable], () => {
  if (page.value !== 1) page.value = 1
  else runNow()
})
watch(page, () => {
  runNow()
  window.scrollTo({ top: 0, behavior: 'smooth' })
})

// The address changed from outside (header link, back button): follow it.
watch(() => route.query, (query) => {
  if (param(query.q) !== q.value.trim()) q.value = param(query.q)
  if (param(query.category) !== category.value) category.value = param(query.category)
  if (param(query.tag) !== tag.value) tag.value = param(query.tag)
  if (sortParam(query.sort) !== sort.value) sort.value = sortParam(query.sort)
  if ((param(query.installable) === '1') !== installable.value) installable.value = param(query.installable) === '1'
  if (pageParam(query.page) !== page.value) page.value = pageParam(query.page)
})

const clearAll = () => {
  q.value = ''
  category.value = ''
  tag.value = ''
  installable.value = false
}

onMounted(() => {
  run()
  loadCategories().catch(() => {})
  if (!q.value) inputEl.value?.focus()
})
onUnmounted(() => clearTimeout(timer))
</script>
