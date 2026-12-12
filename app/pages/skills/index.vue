<template>
  <div>
    <!-- Hero: always dark, on the blueprint backdrop. Runs up under the top bar. -->
    <section class="dark relative isolate -mt-20 overflow-hidden border-b border-line bg-background text-on-surface">
      <RegistryTechField />

      <div class="container-page relative grid grid-cols-[minmax(0,1fr)] gap-12 pb-16 pt-32 sm:pb-20 sm:pt-36 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-14 lg:pb-24 lg:pt-40">
        <!-- Spec sheet -->
        <div>
          <p class="hero-in docs-label" style="--d: 0ms">// skill registry · {{ CLI_PACKAGE }}</p>
          <h1 class="hero-in mt-4 text-4xl font-semibold tracking-tight sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]" style="--d: 60ms">
            Skills that teach your AI agent how I build
          </h1>
          <p class="hero-in mt-5 max-w-xl text-base leading-relaxed text-on-surface-variant md:text-lg" style="--d: 120ms">
            Step-by-step SKILL.md guides from real projects. Add one to Claude Code, Codex, Cursor or VS Code and your agent
            builds the same way, from the design system to the small details.
          </p>

          <RegistryReadout class="hero-in mt-7" style="--d: 180ms" :items="heroReadouts" />

          <!-- Install -->
          <div class="hero-in code-surface mt-7 max-w-xl" style="--d: 240ms">
            <div class="flex items-center justify-between border-b border-white/10 pl-4">
              <span class="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">install</span>
              <div role="group" aria-label="Package runner" class="flex">
                <button
                  v-for="r in RUNNERS"
                  :key="r.id"
                  type="button"
                  class="border-l border-white/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors"
                  :class="runner === r.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'"
                  :aria-pressed="runner === r.id"
                  @click="runner = r.id"
                >
                  {{ r.id }}
                </button>
              </div>
            </div>
            <div class="flex items-stretch">
              <code class="min-w-0 flex-1 truncate px-4 py-3.5 font-mono text-[13px] text-zinc-200"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ pickCommand }}</code>
              <button
                type="button"
                class="shrink-0 border-l border-white/10 px-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                :aria-label="copied === 'pick' ? 'Copied' : `Copy: ${pickCommand}`"
                @click="copy(pickCommand, 'pick')"
              >
                {{ copied === 'pick' ? 'OK' : 'copy' }}
              </button>
            </div>
          </div>
          <p class="hero-in mt-3 max-w-xl text-sm text-on-surface-variant" style="--d: 270ms">
            Run it in your project: pick skills from a list, and it puts each one in your agents' skills folders.
          </p>

          <div class="hero-in mt-7 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[12px]" style="--d: 300ms">
            <a href="#browse" class="text-on-surface transition-colors hover:text-primary">browse the library ↓</a>
            <a v-if="hasInstallable" href="#live" class="text-on-surface-variant transition-colors hover:text-on-surface">watch a live install ↓</a>
          </div>
          <p class="hero-in mt-6 font-mono text-[11px] leading-relaxed text-on-surface-variant" style="--d: 340ms">
            <span class="uppercase tracking-[0.12em]">works with</span>
            <span class="text-on-surface-variant/60"> · </span>
            <span class="text-on-surface/80">{{ WORKS_WITH.join(' · ') }}</span>
          </p>
        </div>

        <!-- Specimen: steps through the skills; hover pauses, a click picks one -->
        <div
          class="hero-in bracketed border border-line bg-card/85 backdrop-blur-sm"
          style="--d: 200ms"
          @mouseenter="paused = true"
          @mouseleave="paused = false"
          @focusin="paused = true"
          @focusout="paused = false"
        >
          <div class="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span class="docs-label">registry / skills</span>
            <span class="docs-label tabular-nums" aria-hidden="true">{{ specimen.length ? `${pad(focus + 1)} / ${pad(specimen.length)}` : '-- / --' }}</span>
          </div>

          <div class="overflow-clip">
            <ul v-if="specimen.length" class="sk-cells grid-cols-2" aria-label="Skills">
              <li v-for="(s, i) in specimen" :key="s.slug">
                <button
                  type="button"
                  class="relative flex h-full min-h-[5.75rem] w-full flex-col items-start gap-1 px-4 py-3.5 text-left transition-colors"
                  :class="i === focus ? 'bracketed bg-fill' : 'hover:bg-fill/50'"
                  :aria-pressed="i === focus"
                  @click="focus = i"
                >
                  <span class="docs-label" :class="i === focus ? '!text-on-surface' : ''">{{ String(i + 1).padStart(3, '0') }}</span>
                  <span class="line-clamp-2 text-sm font-semibold leading-snug text-on-surface">{{ s.title }}</span>
                </button>
              </li>
            </ul>
            <ul v-else class="sk-cells grid-cols-2" aria-hidden="true">
              <li v-for="n in 6" :key="n" class="h-[5.75rem] animate-pulse bg-fill/40"></li>
            </ul>
          </div>

          <!-- The picked skill's frontmatter, and its command -->
          <div class="border-t border-line bg-[rgb(13_17_22)]">
            <pre class="h-[9.75rem] overflow-hidden whitespace-pre-wrap px-4 py-3 font-mono text-[12px] leading-relaxed text-zinc-400" :aria-label="current ? `${current.slug} SKILL.md frontmatter` : undefined"><template v-if="current"><span class="text-zinc-600">---</span>
<span class="text-zinc-200">name</span>: {{ current.slug }}
<span class="text-zinc-200">description</span>: {{ clip(current.description, 90) }}
<span class="text-zinc-200">metadata</span>:
  <span class="text-zinc-200">version</span>: "{{ current.version }}"
  <span class="text-zinc-200">tags</span>: {{ current.tags.slice(0, 5).join(', ') }}
<span class="text-zinc-600">---</span></template><template v-else-if="failed">The skills could not be loaded.</template><template v-else>loading…</template></pre>
            <div class="flex items-stretch border-t border-white/10">
              <span class="hidden items-center px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500 sm:flex">inspect</span>
              <code class="flex min-w-0 flex-1 items-center truncate px-4 py-3 font-mono text-[12.5px] text-zinc-200 sm:pl-0">
                <span class="truncate">{{ current ? addCommand(current.slug) : '…' }}</span>
              </code>
              <button
                v-if="current"
                type="button"
                class="shrink-0 border-l border-white/10 px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                :aria-label="copied === 'specimen' ? 'Copied' : `Copy: ${addCommand(current.slug)}`"
                @click="copy(addCommand(current.slug), 'specimen')"
              >
                {{ copied === 'specimen' ? 'OK' : 'copy' }}
              </button>
              <NuxtLink
                v-if="current"
                :to="`/${current.slug}`"
                class="flex shrink-0 items-center border-l border-white/10 px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-200 transition-colors hover:bg-white/5"
              >
                open<span class="sr-only"> {{ current.title }}</span> →
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Library -->
    <section id="browse" class="relative scroll-mt-20 py-20 md:py-24">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <div class="container-page">
        <RegistryHeading
          label="library"
          title="Browse the skills"
          lead="Each skill is one folder with a SKILL.md. Read the whole guide here before you add it."
          :readouts="libraryReadouts"
        />
      </div>

      <div class="mx-auto mt-10 w-full max-w-[88rem] px-4 sm:px-6 lg:px-12">
        <div class="bracketed border border-line bg-card">
          <!-- Toolbar: stays under the top bar while you scroll the grid -->
          <div class="sticky top-[4.5rem] z-20 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-line bg-card/95 px-3 py-2.5 backdrop-blur sm:top-[5rem]">
            <form role="search" class="flex h-10 min-w-0 flex-1 basis-64 items-center gap-2.5 border border-line bg-background px-3 focus-within:border-primary" @submit.prevent="searchEl?.blur()">
              <label for="skill-search" class="shrink-0 font-mono text-[13px] text-on-surface-variant">
                <span aria-hidden="true">$ find</span><span class="sr-only">Search skills</span>
              </label>
              <input
                id="skill-search"
                ref="searchEl"
                v-model="query"
                type="search"
                autocomplete="off"
                spellcheck="false"
                placeholder="a skill, tag or word"
                class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[13px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-0 [&::-webkit-search-cancel-button]:hidden"
                @keydown.esc="query = ''"
              />
              <button v-if="query" type="button" class="docs-label shrink-0 transition-colors hover:text-on-surface" @click="query = ''; searchEl?.focus()">clear</button>
              <kbd v-else class="docs-kbd hidden shrink-0 sm:block">{{ shortcutLabel }}</kbd>
            </form>
            <span class="docs-label shrink-0 tabular-nums" aria-live="polite">{{ skills ? `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}` : 'loading' }}</span>
            <div class="sk-seg shrink-0" role="group" aria-label="Sort by">
              <button v-for="o in SORT_OPTIONS" :key="o.value" type="button" :aria-pressed="sort === o.value" @click="sort = o.value">{{ o.label }}</button>
            </div>
          </div>

          <!-- Grid -->
          <div class="overflow-clip">
            <div v-if="!skills" class="sk-cells sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" aria-hidden="true">
              <div v-for="n in 4" :key="n" class="h-60 animate-pulse bg-fill/40"></div>
            </div>
            <div v-else-if="filtered.length" class="sk-cells sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              <!-- Stagger capped at the 6th cell, so a long list doesn't keep cells waiting. -->
              <RegistrySkillCell
                v-for="(skill, i) in shown"
                :key="skill.slug"
                v-reveal="Math.min(i, 5) * 50"
                :skill="skill"
                :index="i + 1"
                :href="`/${skill.slug}`"
              >
                <template #action>
                  <RegistryFavoriteButton :slug="skill.slug" :label="skill.title" compact />
                </template>
              </RegistrySkillCell>
            </div>
            <div v-else class="flex flex-col items-center px-6 py-16 text-center">
              <p class="font-mono text-[13px] text-on-surface-variant">
                <template v-if="failed">$ fetch /api/skills <span class="text-red-600 dark:text-red-400">× failed</span></template>
                <template v-else>$ find "{{ query.trim() }}" <span class="text-on-surface">→ 0 matches</span></template>
              </p>
              <p class="mt-3 font-medium text-on-surface">{{ failed ? 'The skills could not be loaded.' : 'No skill matches that.' }}</p>
              <p class="mt-1 text-sm text-on-surface-variant">{{ failed ? 'Check your connection and try again.' : 'Try another word, or search inside the guides.' }}</p>
              <div class="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" class="btn-secondary" @click="failed ? retry() : reset()">{{ failed ? 'Try again' : 'Show every skill' }}</button>
                <NuxtLink v-if="!failed && query.trim()" :to="{ path: '/search', query: { q: query.trim() } }" class="btn-secondary">Search inside the guides →</NuxtLink>
              </div>
            </div>
          </div>

          <!-- Status strip; it also loads the next cells when it scrolls into view -->
          <div ref="moreEl" class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3">
            <span class="docs-label tabular-nums">showing {{ shown.length }} / {{ filtered.length }}</span>
            <span class="relative h-px min-w-[4rem] flex-1 bg-line" aria-hidden="true">
              <span class="absolute inset-y-0 left-0 bg-on-surface transition-[width] duration-300" :style="{ width: `${filtered.length ? (shown.length / filtered.length) * 100 : 0}%` }"></span>
            </span>
            <NuxtLink v-if="query.trim() && filtered.length" :to="{ path: '/search', query: { q: query.trim() } }" class="docs-label transition-colors hover:text-on-surface">search inside the guides →</NuxtLink>
            <button v-if="shown.length < filtered.length" type="button" class="docs-label transition-colors hover:text-on-surface" @click="limit += PAGE_SIZE">load more ↓</button>
            <span v-else-if="skills" class="docs-label">end</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Live install: the CLI's steps, run in the browser on the registry's real files -->
    <section v-if="hasInstallable" id="live" class="relative scroll-mt-20 border-t border-line py-20 md:py-24">
      <div class="container-page">
        <RegistryHeading
          label="live install"
          title="Watch an install, step by step"
          lead="Pick a skill and your agents. This runs the same checks as npx panha-skills add on the registry's real files, and shows the folder each agent reads. Nothing is written to your computer from here."
        />
      </div>
      <div v-reveal class="mx-auto mt-10 w-full max-w-[88rem] px-4 sm:px-6 lg:px-12">
        <RegistryLiveInstall :skills="skills" :initial="featured?.installable ? featured.slug : null" />
      </div>
    </section>

    <!-- Handbook -->
    <section id="how-to-use" class="relative scroll-mt-20 border-t border-line bg-surface py-20 md:py-24">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />
      <div class="container-page">
        <RegistryHeading
          label="handbook"
          title="From this page to your agent in a minute"
          lead="A skill is one Markdown file, SKILL.md. Your agent reads it when a task matches its description and follows the steps."
        />
        <ol class="sk-grid bracketed mt-10 md:grid-cols-3">
          <li v-for="(step, i) in STEPS" :key="step.title" v-reveal="i * 70" class="flex flex-col p-6">
            <p class="docs-label flex items-center gap-2">
              <span class="text-on-surface">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="h-px flex-1 border-t border-dotted border-on-surface-variant/40" aria-hidden="true"></span>
              <span>{{ step.tag }}</span>
            </p>
            <h3 class="mt-4 text-lg font-semibold tracking-tight text-on-surface">{{ step.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-on-surface-variant" v-html="step.html"></p>
            <div class="code-surface mt-auto">
              <p class="border-b border-white/10 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-500">ref {{ String(i + 1).padStart(2, '0') }}</p>
              <code class="block px-3.5 py-2.5 font-mono text-[12.5px] text-zinc-200"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ step.command }}</code>
            </div>
          </li>
        </ol>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'
import { AGENTS } from '#shared/agents'
import { CLI_PACKAGE } from '#shared/registry'
import { SKILLS_SEO, type SkillSort, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useClipboard } from '~/composables/useClipboard'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

definePageMeta({ layout: 'skills' })
useHead({ title: SKILLS_SEO.title, meta: [{ name: 'description', content: SKILLS_SEO.description }] })

const WORKS_WITH = AGENTS.filter(a => a.id !== 'universal').map(a => a.name)

const SORT_OPTIONS: { value: SkillSort; label: string }[] = [
  { value: 'featured', label: 'featured' },
  { value: 'popular', label: 'popular' },
  { value: 'updated', label: 'updated' },
  { value: 'name', label: 'a–z' },
]
const PAGE_SIZE = 12

const RUNNERS = [
  { id: 'npm', run: 'npx' },
  { id: 'pnpm', run: 'pnpm dlx' },
  { id: 'bun', run: 'bunx' },
] as const
type Runner = (typeof RUNNERS)[number]['id']
const runner = ref<Runner>('npm')
const run = computed(() => RUNNERS.find(r => r.id === runner.value)!.run)
/** `add` with no name opens a picker of every skill. */
const pickCommand = computed(() => `${run.value} ${CLI_PACKAGE} add`)
const addCommand = (slug: string) => `${run.value} ${CLI_PACKAGE} add ${slug}`

// Static text (no user input), so v-html is safe here.
const STEPS = [
  {
    tag: 'browse',
    title: 'Pick a skill',
    html: 'Search or browse. Each page shows the whole guide and its files, so you can read what your agent will do before you add it.',
    command: `npx ${CLI_PACKAGE} search nuxt`
  },
  {
    tag: 'install',
    title: 'Install it with one command',
    html: 'Run it in your project. It finds your agents (Claude Code, Codex, Cursor, OpenCode, Copilot, Gemini CLI) and puts the skill in each one\'s skills folder.',
    command: `npx ${CLI_PACKAGE} add <name>`
  },
  {
    tag: 'use',
    title: 'Let your agent use it',
    html: 'Start a new agent session. The agent reads the skill when a task matches its description. <code>update</code> keeps it current.',
    command: `npx ${CLI_PACKAGE} update`
  }
]

const { skills, failed, load } = useAgentSkills()
load()

const retry = () => {
  skills.value = null
  load()
}

const { copied, copy } = useClipboard(2000)
const pad = (n: number) => String(n).padStart(2, '0')
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

const featured = computed(() => skills.value?.find(s => s.featured) ?? null)
// The live install section needs a skill the CLI can install (one in the GitHub repository).
// Shown while the list loads, so the page doesn't jump when it arrives.
const hasInstallable = computed(() => !skills.value || skills.value.some(s => s.installable))

const heroReadouts = computed<ReadoutItem[]>(() => [
  { label: 'skills', value: skills.value ? skills.value.length : '--', live: !!skills.value?.length },
  { label: 'agents', value: WORKS_WITH.length },
  { label: 'format', value: 'SKILL.md' },
  { label: 'license', value: 'MIT' },
])
const libraryReadouts = computed<ReadoutItem[]>(() => {
  const list = skills.value ?? []
  return [
    { label: 'total', value: skills.value ? list.length : '--' },
    { label: 'cli', value: skills.value ? list.filter(s => s.installable).length : '--' },
    { label: 'featured', value: skills.value ? list.filter(s => s.featured).length : '--' },
  ]
})

// Specimen: the first six skills (featured first). The focus steps on every 1.6s unless
// the pointer or keyboard focus is on it, or motion is reduced.
const specimen = computed(() => (skills.value ?? []).slice(0, 6))
const focus = ref(0)
const paused = ref(false)
const current = computed(() => specimen.value[focus.value] ?? null)
watch(specimen, () => { focus.value = 0 })
let stepTimer: ReturnType<typeof setInterval> | undefined

// Library
const query = ref('')
const searchEl = ref<HTMLInputElement | null>(null)
const sort = ref<SkillSort>('featured')
const limit = ref(PAGE_SIZE)

const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0)
const COMPARE: Record<SkillSort, (a: SkillSummary, b: SkillSummary) => number> = {
  // The API's order is already featured first.
  featured: () => 0,
  popular: (a, b) => (b.installs ?? -1) - (a.installs ?? -1) || a.title.localeCompare(b.title),
  updated: (a, b) => time(b.updatedAt) - time(a.updatedAt) || a.title.localeCompare(b.title),
  name: (a, b) => a.title.localeCompare(b.title),
}

const filtered = computed(() => {
  const terms = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return (skills.value ?? []).filter(s => {
    const text = [s.title, s.slug, s.description, ...s.tags].join(' ').toLowerCase()
    return terms.every(t => text.includes(t))
  }).sort(COMPARE[sort.value])
})
const shown = computed(() => filtered.value.slice(0, limit.value))
watch([query, sort], () => { limit.value = PAGE_SIZE })

const reset = () => {
  query.value = ''
  sort.value = 'featured'
}

// The status strip loads the next cells when it comes into view (infinite scroll).
const moreEl = ref<HTMLElement | null>(null)
let moreObserver: IntersectionObserver | null = null

// "/" or Ctrl+K / ⌘K focuses the search.
const isMac = ref(false)
const shortcutLabel = computed(() => (isMac.value ? '⌘K' : 'Ctrl K'))
const onKey = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement | null
  const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
    e.preventDefault()
    searchEl.value?.focus({ preventScroll: true })
    searchEl.value?.select()
    searchEl.value?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
}

onMounted(() => {
  isMac.value = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  window.addEventListener('keydown', onKey)
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    stepTimer = setInterval(() => {
      if (!paused.value && specimen.value.length && !document.hidden) focus.value = (focus.value + 1) % specimen.value.length
    }, 1600)
  }
  moreObserver = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting && shown.value.length < filtered.value.length) limit.value += PAGE_SIZE
  }, { rootMargin: '0px 0px 200px 0px' })
  if (moreEl.value) moreObserver.observe(moreEl.value)
})
onBeforeUnmount(() => moreObserver?.disconnect())
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  clearInterval(stepTimer)
})
</script>

<style scoped>
#how-to-use p :deep(code) {
  @apply border border-line bg-background px-1 py-px font-mono text-[12px] text-on-surface;
}
</style>
