<template>
  <div>
    <!-- Hero -->
    <!-- Same backdrop and interactive grid as the portfolio hero; the lines ease in with a short stagger. -->
    <section class="relative isolate overflow-hidden">
      <div aria-hidden="true" class="hero-backdrop pointer-events-none absolute inset-0 -z-10"></div>
      <HeroGrid />

      <div class="container-page pb-14 pt-16 text-center sm:pb-16 sm:pt-24">
        <span class="hero-in inline-flex items-center gap-2 rounded-full border border-line bg-background/70 px-3 py-1 text-xs font-medium text-on-surface-variant backdrop-blur" style="--d: 0ms">
          <span class="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span class="ping-soft absolute inset-0 rounded-full bg-primary"></span>
            <span class="relative h-1.5 w-1.5 rounded-full bg-primary"></span>
          </span>
          Free SKILL.md guides from real projects
        </span>

        <h1 class="hero-in mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-on-surface sm:text-5xl lg:text-[3.5rem] lg:leading-[1.1]" style="--d: 60ms">
          Skills that teach your AI agent <span class="text-primary">how I build</span>
        </h1>
        <p class="hero-in mx-auto mt-5 max-w-2xl text-base leading-relaxed text-on-surface-variant md:text-lg" style="--d: 120ms">
          Step-by-step guides your coding agent can follow. Add one to Claude Code, Codex, Cursor or VS Code and it
          builds the same way I do, from the design system to the small details.
        </p>

        <!-- Search -->
        <form class="hero-in mx-auto mt-9 max-w-xl" style="--d: 180ms" role="search" @submit.prevent="jumpToResults">
          <label for="skill-search" class="sr-only">Search skills</label>
          <div class="relative">
            <span class="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant" aria-hidden="true">search</span>
            <input
              id="skill-search"
              ref="searchEl"
              v-model="query"
              type="search"
              autocomplete="off"
              spellcheck="false"
              placeholder="Search skills"
              class="input !h-12 !rounded-xl !pl-11 !pr-16 !text-[15px] shadow-sm"
              @keydown.esc="query = ''"
            />
            <kbd class="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] text-on-surface-variant sm:block">
              {{ shortcutLabel }}
            </kbd>
          </div>
        </form>

        <div class="hero-in mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2.5 text-sm text-on-surface-variant" style="--d: 240ms">
          <span class="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">
            {{ skills ? `${skills.length} ${skills.length === 1 ? 'skill' : 'skills'}` : 'Loading skills' }}
          </span>
          <span>Works with</span>
          <ul class="flex flex-wrap justify-center gap-2">
            <li v-for="agent in WORKS_WITH" :key="agent.name" class="chip !rounded-full !bg-background">
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">{{ agent.icon }}</span>
              {{ agent.name }}
            </li>
          </ul>
        </div>

        <div class="hero-in mx-auto mt-8 max-w-md text-left" style="--d: 300ms">
          <RegistryCommandLine :command="`npx panha-skills add ${featured?.installable ? featured.slug : 'flutter-development'}`" />
          <a v-if="hasInstallable" href="#live" class="mt-3 flex items-center justify-center gap-1 text-sm font-medium text-primary hover:underline">
            Watch what it does, step by step
            <span class="material-symbols-outlined text-[17px]" aria-hidden="true">arrow_downward</span>
          </a>
        </div>
      </div>
    </section>

    <!-- Browse -->
    <section id="browse" class="scroll-mt-16 pb-20 md:pb-28">
      <div class="container-page">
        <!-- Featured -->
        <!-- A wide card, so a gentler tilt (3°) than the grid cards. -->
        <article v-if="featured && showFeatured" v-reveal v-tilt="3" class="card card-hover group relative grid overflow-hidden lg:grid-cols-[1.1fr_1fr]">
          <div class="flex flex-col p-7 sm:p-9">
            <div class="flex flex-wrap items-center gap-2.5 text-xs">
              <span class="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 font-semibold text-white dark:text-zinc-950">
                <span class="material-symbols-outlined text-[14px]" aria-hidden="true">star</span>
                Featured
              </span>
            </div>
            <h2 class="mt-4 text-2xl font-semibold tracking-tight text-on-surface sm:text-3xl">
              <NuxtLink :to="`/${featured.slug}`" class="after:absolute after:inset-0 after:rounded-2xl">{{ featured.title }}</NuxtLink>
            </h2>
            <p class="mt-3 line-clamp-4 leading-relaxed text-on-surface-variant">{{ featured.description }}</p>
            <ul v-if="featured.tags.length" class="mt-5 flex flex-wrap gap-1.5" aria-label="Tags">
              <li v-for="tag in featured.tags" :key="tag" class="chip">{{ tag }}</li>
            </ul>
            <div class="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-7 text-sm text-on-surface-variant">
              <span class="inline-flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">schedule</span>{{ featured.minutes }} min read
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">format_list_bulleted</span>{{ featured.sections }} sections
              </span>
              <span class="ml-auto inline-flex items-center gap-1 font-medium text-primary">
                Read the skill
                <span class="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true">arrow_forward</span>
              </span>
            </div>
          </div>

          <!-- What the file looks like -->
          <div class="hidden border-l border-line bg-zinc-950 lg:flex lg:flex-col" aria-hidden="true">
            <div class="flex items-center gap-2 border-b border-white/10 px-5 py-3">
              <span class="h-2.5 w-2.5 rounded-full bg-white/15"></span>
              <span class="h-2.5 w-2.5 rounded-full bg-white/15"></span>
              <span class="h-2.5 w-2.5 rounded-full bg-white/15"></span>
              <span class="ml-2 truncate font-mono text-xs text-zinc-400">.claude/skills/{{ featured.slug }}/SKILL.md</span>
            </div>
            <pre class="flex-1 overflow-hidden whitespace-pre-wrap p-6 font-mono text-[12.5px] leading-relaxed text-zinc-300"><span class="text-zinc-500">---</span>
<span class="text-blue-300">name</span>: {{ featured.slug }}
<span class="text-blue-300">description</span>: {{ clip(featured.description, 150) }}
<span class="text-blue-300">metadata</span>:
  <span class="text-blue-300">version</span>: "{{ featured.version }}"
  <span class="text-blue-300">tags</span>: {{ featured.tags.join(', ') }}
<span class="text-zinc-500">---</span>

<span class="text-zinc-100"># {{ featured.title }}</span></pre>
          </div>
        </article>

        <!-- Filters -->
        <div v-reveal class="flex flex-wrap items-end justify-between gap-4" :class="featured && showFeatured ? 'mt-14' : ''">
          <div>
            <h2 class="text-xl font-semibold tracking-tight text-on-surface">
              {{ query.trim() ? `Results for “${query.trim()}”` : 'All skills' }}
            </h2>
            <p class="mt-1 text-sm text-on-surface-variant" aria-live="polite">
              <template v-if="skills">Showing {{ filtered.length }} of {{ skills.length }}</template>
              <template v-else>Loading…</template>
              <template v-if="query.trim()">
                <span aria-hidden="true"> · </span>
                <NuxtLink :to="{ path: '/search', query: { q: query.trim() } }" class="font-medium text-primary hover:underline">Search inside the guides</NuxtLink>
              </template>
            </p>
          </div>
          <div>
            <label for="skill-sort" class="sr-only">Sort by</label>
            <select id="skill-sort" v-model="sort" class="input !w-auto !rounded-full !py-1.5 !pr-9 text-sm">
              <option v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
        </div>

        <!-- Grid -->
        <div v-if="!skills" class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-64 animate-pulse bg-surface"></div>
        </div>
        <template v-else-if="filtered.length">
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <!-- Stagger capped at the 6th card, so a long list doesn't keep cards waiting. -->
            <AgentSkillCard
              v-for="(skill, i) in paged"
              :key="skill.slug"
              v-reveal="Math.min(i, 5) * 70"
              v-tilt
              :skill="skill"
              :href="`/${skill.slug}`"
              show-stats
            >
              <template #action>
                <RegistryFavoriteButton :slug="skill.slug" :label="skill.title" compact />
              </template>
            </AgentSkillCard>
          </div>
          <RegistryPagination v-model:page="page" class="mt-10" :total="filtered.length" :page-size="PAGE_SIZE" label="Skills pages" />
        </template>
        <div v-else v-reveal class="card mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span class="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">{{ failed ? 'cloud_off' : 'search_off' }}</span>
          <p class="mt-3 font-medium text-on-surface">{{ failed ? 'The skills could not be loaded.' : 'No skills match your search.' }}</p>
          <p class="mt-1 text-sm text-on-surface-variant">{{ failed ? 'Check your connection and try again.' : 'Try another word, or show every skill.' }}</p>
          <button type="button" class="btn-secondary mt-5" @click="failed ? retry() : reset()">
            {{ failed ? 'Try again' : 'Show all skills' }}
          </button>
        </div>
      </div>
    </section>

    <!-- Live install: the CLI's steps, run in the browser on the registry's real files -->
    <section v-if="hasInstallable" id="live" class="section !pt-0 scroll-mt-16">
      <div class="container-page">
        <SectionHeading
          center
          eyebrow="Live install"
          title="Watch an install, step by step"
          lead="Pick a skill and your agents. This runs the same checks as npx panha-skills add on the registry's real files, and shows the folder each agent reads. Nothing is written to your computer from here."
        />
      </div>
      <div v-reveal class="mx-auto mt-10 w-full max-w-[88rem] px-5 sm:px-8">
        <RegistryLiveInstall :skills="skills" :initial="featured?.installable ? featured.slug : null" />
      </div>
    </section>

    <!-- How to use -->
    <section id="how-to-use" class="section section-alt scroll-mt-16">
      <div class="container-page">
        <SectionHeading
          eyebrow="How to use"
          title="From this page to your agent in a minute"
          lead="A skill is one Markdown file, SKILL.md. Your agent reads it when a task matches its description and follows the steps."
        />
        <ol class="mt-12 grid gap-5 md:grid-cols-3">
          <li v-for="(step, i) in STEPS" :key="step.title" v-reveal="i * 70" class="card p-6">
            <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">{{ i + 1 }}</span>
            <h3 class="mt-4 font-semibold text-on-surface">{{ step.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-on-surface-variant" v-html="step.html"></p>
          </li>
        </ol>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { AGENTS } from '#shared/agents'
import { SKILLS_SEO, type SkillSort, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })
useHead({ title: SKILLS_SEO.title, meta: [{ name: 'description', content: SKILLS_SEO.description }] })

const AGENT_ICONS: Record<string, string> = {
  'claude-code': 'terminal',
  codex: 'code',
  cursor: 'arrow_selector_tool',
  opencode: 'data_object',
  'github-copilot': 'smart_toy',
  'gemini-cli': 'auto_awesome',
}
const WORKS_WITH = AGENTS.filter(a => a.id !== 'universal').map(a => ({ name: a.name, icon: AGENT_ICONS[a.id] ?? 'code' }))

const SORT_OPTIONS: { value: SkillSort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'popular', label: 'Most installed' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'name', label: 'Name' },
]
const PAGE_SIZE = 12

// Static text (no user input), so v-html is safe here.
const STEPS = [
  {
    title: 'Pick a skill',
    html: 'Search or browse. Each page shows the whole guide and its files, so you can read what your agent will do before you add it.'
  },
  {
    title: 'Install it with one command',
    html: 'Run <code>npx panha-skills add &lt;name&gt;</code> in your project. It finds your agents (Claude Code, Codex, Cursor, OpenCode, Copilot, Gemini CLI) and puts the skill in each one\'s skills folder.'
  },
  {
    title: 'Let your agent use it',
    html: 'Start a new agent session. The agent reads the skill when a task matches its description. <code>npx panha-skills update</code> keeps it current.'
  }
]

const { skills, failed, load } = useAgentSkills()
load()

const retry = () => {
  skills.value = null
  load()
}

const query = ref('')
const searchEl = ref<HTMLInputElement | null>(null)

const featured = computed(() => skills.value?.find(s => s.featured) ?? null)
// The live install section needs a skill the CLI can install (one in the GitHub repository).
// Shown while the list loads, so the page doesn't jump when it arrives.
const hasInstallable = computed(() => !skills.value || skills.value.some(s => s.installable))
const showFeatured = computed(() => !query.value.trim())

const sort = ref<SkillSort>('featured')
const page = ref(1)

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

const paged = computed(() => filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

watch([query, sort], () => { page.value = 1 })
watch(page, () => document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' }))

const reset = () => {
  query.value = ''
  sort.value = 'featured'
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

const jumpToResults = () => {
  searchEl.value?.blur()
  document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' })
}

// "/" or Ctrl+K / ⌘K focuses the search.
const isMac = ref(false)
const shortcutLabel = computed(() => (isMac.value ? '⌘K' : 'Ctrl K'))
const onKey = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement | null
  const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
    e.preventDefault()
    searchEl.value?.focus()
    searchEl.value?.select()
  }
}

onMounted(() => {
  isMac.value = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
#how-to-use :deep(code) {
  @apply rounded bg-background px-1 py-0.5 font-mono text-[12px] text-on-surface ring-1 ring-line;
}
</style>
