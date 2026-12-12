<template>
  <div>
    <SkillsPageHeader eyebrow="Search" title="Search skills" lead="Search titles, tags and the full text of every skill.">
      <form role="search" class="bracketed flex h-12 min-w-0 items-center gap-3 border border-line bg-card px-4 transition-colors focus-within:border-primary" @submit.prevent="runNow">
        <label for="search-q" class="shrink-0 font-mono text-[14px] text-on-surface-variant">
          <span aria-hidden="true">$ find</span><span class="sr-only">Search skills</span>
        </label>
        <input
          id="search-q"
          ref="inputEl"
          v-model="q"
          type="search"
          autocomplete="off"
          spellcheck="false"
          placeholder="dark mode, avatar, nuxt"
          class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-0 [&::-webkit-search-cancel-button]:hidden"
          @keydown.esc="q = ''"
        />
        <button v-if="q" type="button" class="docs-label shrink-0 transition-colors hover:text-on-surface" @click="q = ''; inputEl?.focus()">clear</button>
        <kbd v-else class="docs-kbd hidden shrink-0 sm:block" aria-hidden="true">enter ↵</kbd>
      </form>
    </SkillsPageHeader>

    <section class="relative py-12 md:pb-24 md:pt-14">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <div class="mx-auto w-full max-w-[88rem] px-4 sm:px-6 lg:px-12">
        <div class="bracketed border border-line bg-card">
          <!-- Toolbar: the count, the sort and the CLI filter; stays under the top bar -->
          <div class="sticky top-[4.5rem] z-20 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-line bg-card/95 px-3 py-2.5 backdrop-blur sm:top-[5rem]">
            <p class="docs-label min-w-0 flex-1 basis-48 truncate tabular-nums" aria-live="polite">
              <template v-if="loading">searching…</template>
              <template v-else-if="results">
                <span class="text-on-surface">{{ total }}</span> {{ total === 1 ? 'skill' : 'skills' }}<template v-if="q.trim()"> for “<span class="normal-case tracking-normal text-on-surface">{{ q.trim() }}</span>”</template>
              </template>
              <template v-else>loading</template>
            </p>
            <div class="sk-seg shrink-0" role="group" aria-label="Sort by">
              <button v-for="o in sortOptions" :key="o.value" type="button" :aria-pressed="sort === o.value" @click="sort = o.value">{{ o.label }}</button>
            </div>
            <label
              class="inline-flex h-[30px] shrink-0 cursor-pointer select-none items-center gap-2 border border-line px-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
              :class="installable ? 'border-on-surface bg-on-surface text-background' : 'bg-card text-on-surface-variant hover:text-on-surface'"
            >
              <input v-model="installable" type="checkbox" class="sr-only" />
              <span class="flex h-2.5 w-2.5 items-center justify-center border" :class="installable ? 'border-background' : 'border-current'" aria-hidden="true">
                <span v-if="installable" class="h-1 w-1 bg-background"></span>
              </span>
              cli only
            </label>
          </div>

          <!-- Results -->
          <div class="overflow-clip">
            <div v-if="loading && !results" class="sk-cells sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
              <div v-for="n in 3" :key="n" class="h-60 animate-pulse bg-fill/40"></div>
            </div>
            <div
              v-else-if="results?.length"
              class="sk-cells transition-opacity sm:grid-cols-2 lg:grid-cols-3"
              :class="{ 'opacity-60': loading }"
              :aria-busy="loading"
            >
              <RegistrySkillCell
                v-for="(s, i) in results"
                :key="s.slug"
                v-reveal="Math.min(i, 5) * 50"
                :skill="s"
                :index="offset + i + 1"
                :href="`/${s.slug}`"
              >
                <template #action>
                  <RegistryFavoriteButton :slug="s.slug" :label="s.title" compact />
                </template>
              </RegistrySkillCell>
            </div>
            <div v-else-if="results" class="flex flex-col items-center px-6 py-16 text-center">
              <p class="max-w-full break-words font-mono text-[13px] text-on-surface-variant">
                <template v-if="failed">$ fetch /api/skills <span class="text-red-600 dark:text-red-400">× failed</span></template>
                <template v-else>$ {{ findCommand }} <span class="text-on-surface">→ 0 matches</span></template>
              </p>
              <p class="mt-3 font-medium text-on-surface">{{ failed ? 'Search is unavailable right now.' : 'No skills match.' }}</p>
              <p class="mt-1 text-sm text-on-surface-variant">{{ failed ? 'Try again in a moment.' : 'Try fewer or different words.' }}</p>
              <div v-if="failed || q || installable" class="mt-6 flex flex-wrap justify-center gap-3">
                <button v-if="failed" type="button" class="btn-secondary" @click="runNow">Try again</button>
                <button v-if="q || installable" type="button" class="btn-secondary" @click="clearAll">Clear the search</button>
              </div>
            </div>
          </div>

          <!-- Status strip: where you are, and the pager -->
          <div v-if="results?.length" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-line px-4 py-3">
            <span class="docs-label tabular-nums">page {{ pad(Math.min(page, pages)) }} / {{ pad(pages) }}</span>
            <span class="docs-label hidden tabular-nums sm:inline">{{ offset + 1 }}–{{ offset + results.length }} of {{ total }}</span>
            <span class="relative hidden h-px min-w-[3rem] flex-1 bg-line sm:block" aria-hidden="true">
              <span class="absolute inset-y-0 left-0 bg-on-surface transition-[width] duration-300" :style="{ width: `${total ? ((offset + results.length) / total) * 100 : 0}%` }"></span>
            </span>
            <RegistryPagination v-model:page="page" :total="total" :page-size="PAGE_SIZE" label="Search result pages" />
            <span v-if="pages <= 1" class="docs-label ml-auto sm:ml-0">end</span>
          </div>
        </div>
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
  meta: [{ name: 'description', content: 'Search the agent skills by keyword.' }]
})

const route = useRoute()
const router = useRouter()
const { searchPage } = useAgentSkills()
const PAGE_SIZE = 12

const param = (v: unknown) => (typeof v === 'string' ? v : '')
const sortParam = (v: unknown): SkillSort => ((SKILL_SORTS as readonly string[]).includes(param(v)) ? (param(v) as SkillSort) : 'featured')
const pageParam = (v: unknown) => Math.max(1, Math.min(10_000, Number.parseInt(param(v), 10) || 1))
const q = ref(param(route.query.q))
const sort = ref<SkillSort>(sortParam(route.query.sort))
const installable = ref(param(route.query.installable) === '1')
const page = ref(pageParam(route.query.page))
const results = ref<SkillSummary[] | null>(null)
const total = ref(0)
const loading = ref(false)
const failed = ref(false)
const inputEl = ref<HTMLInputElement | null>(null)
/** Position of the first shown result (for the 001, 002… numbers), set with the results. */
const offset = ref(0)

const pad = (n: number) => String(n).padStart(2, '0')
const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const sortOptions = computed<{ value: SkillSort; label: string }[]>(() => [
  { value: 'featured', label: q.value.trim() ? 'best match' : 'featured' },
  { value: 'popular', label: 'popular' },
  { value: 'updated', label: 'updated' },
  { value: 'name', label: 'a–z' },
])
/** The search as a command, for the empty state: find "dark mode" --cli-only */
const findCommand = computed(() => ['find', q.value.trim() ? `"${q.value.trim()}"` : '', installable.value ? '--cli-only' : ''].filter(Boolean).join(' '))

let request = 0
const run = async () => {
  const id = ++request
  loading.value = true
  failed.value = false
  // Keep the search in the address bar, so it can be shared and survives a reload.
  const state = {
    q: q.value.trim(),
    sort: sort.value === 'featured' ? '' : sort.value,
    installable: installable.value ? '1' : '',
    page: page.value > 1 ? String(page.value) : '',
  }
  router.replace({ query: Object.fromEntries(Object.entries(state).filter(([, v]) => v)) })
  try {
    const res = await searchPage({ q: state.q, sort: sort.value, installable: installable.value }, page.value, PAGE_SIZE)
    if (id !== request) return
    // Past the last page (results changed since the link was made): go to the last one.
    const last = Math.max(1, Math.ceil(res.total / PAGE_SIZE))
    if (page.value > last) {
      page.value = last
      return
    }
    results.value = res.items
    total.value = res.total
    offset.value = (page.value - 1) * PAGE_SIZE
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
watch([sort, installable], () => {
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
  if (sortParam(query.sort) !== sort.value) sort.value = sortParam(query.sort)
  if ((param(query.installable) === '1') !== installable.value) installable.value = param(query.installable) === '1'
  if (pageParam(query.page) !== page.value) page.value = pageParam(query.page)
})

const clearAll = () => {
  q.value = ''
  installable.value = false
}

onMounted(() => {
  run()
  if (!q.value) inputEl.value?.focus()
})
onUnmounted(() => clearTimeout(timer))
</script>
