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
              {{ results.length }} {{ results.length === 1 ? 'skill' : 'skills' }}<template v-if="q.trim()"> for “{{ q.trim() }}”</template>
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
          </div>
        </div>

        <!-- Results -->
        <div v-if="loading && !results" class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-64 animate-pulse bg-surface"></div>
        </div>
        <div v-else-if="results?.length" class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" :class="{ 'opacity-60 transition-opacity': loading }">
          <AgentSkillCard
            v-for="(s, i) in results"
            :key="s.slug"
            v-reveal="Math.min(i, 5) * 70"
            v-tilt
            :skill="s"
            :href="`/${s.slug}`"
          />
        </div>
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
import { SKILLS_SEO, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })
useHead({
  title: `Search skills · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'Search the agent skills by keyword, category or tag.' }]
})

const route = useRoute()
const router = useRouter()
const { search, categories, tags, loadCategories } = useAgentSkills()

const param = (v: unknown) => (typeof v === 'string' ? v : '')
const q = ref(param(route.query.q))
const category = ref(param(route.query.category))
const tag = ref(param(route.query.tag))
const results = ref<SkillSummary[] | null>(null)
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
  const query = Object.fromEntries(Object.entries({ q: q.value.trim(), category: category.value, tag: tag.value }).filter(([, v]) => v))
  router.replace({ query })
  try {
    const list = await search({ q: q.value.trim(), category: category.value, tag: tag.value })
    if (id === request) results.value = list
  } catch {
    if (id === request) {
      failed.value = true
      results.value = []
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

watch(q, runSoon)
watch([category, tag], runNow)

// The address changed from outside (header link, back button): follow it.
watch(() => route.query, (query) => {
  if (param(query.q) !== q.value.trim()) q.value = param(query.q)
  if (param(query.category) !== category.value) category.value = param(query.category)
  if (param(query.tag) !== tag.value) tag.value = param(query.tag)
})

const clearAll = () => {
  q.value = ''
  category.value = ''
  tag.value = ''
}

onMounted(() => {
  run()
  loadCategories().catch(() => {})
  if (!q.value) inputEl.value?.focus()
})
onUnmounted(() => clearTimeout(timer))
</script>
