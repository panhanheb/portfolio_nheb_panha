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
              placeholder="Search skills, tags or categories"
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
            <li v-for="agent in AGENTS" :key="agent.name" class="chip !rounded-full !bg-background">
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">{{ agent.icon }}</span>
              {{ agent.name }}
            </li>
          </ul>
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
              <span class="font-semibold uppercase tracking-wider text-primary">{{ featured.category }}</span>
            </div>
            <h2 class="mt-4 text-2xl font-semibold tracking-tight text-on-surface sm:text-3xl">
              <NuxtLink :to="`/${featured.slug}`" class="after:absolute after:inset-0 after:rounded-2xl">{{ featured.title }}</NuxtLink>
            </h2>
            <p class="mt-3 line-clamp-4 leading-relaxed text-on-surface-variant">{{ featured.description }}</p>
            <ul v-if="featured.tags.length" class="mt-5 flex flex-wrap gap-1.5" aria-label="Tags">
              <li v-for="tag in featured.tags" :key="tag">
                <NuxtLink :to="`/tags/${slugify(tag)}`" class="chip relative z-10 transition-colors hover:border-primary/40 hover:text-on-surface">{{ tag }}</NuxtLink>
              </li>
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
<span class="text-indigo-300">name</span>: {{ featured.slug }}
<span class="text-indigo-300">description</span>: {{ clip(featured.description, 150) }}
<span class="text-indigo-300">metadata</span>:
  <span class="text-indigo-300">category</span>: {{ featured.category }}
  <span class="text-indigo-300">tags</span>: {{ featured.tags.join(', ') }}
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
              <span aria-hidden="true"> · </span>
              <NuxtLink v-if="query.trim()" :to="{ path: '/search', query: { q: query.trim() } }" class="font-medium text-primary hover:underline">Search inside the guides</NuxtLink>
              <NuxtLink v-else to="/categories" class="font-medium text-primary hover:underline">Browse by category</NuxtLink>
            </p>
          </div>
          <div v-if="categories.length > 2" role="group" aria-label="Filter by category" class="flex flex-wrap gap-2">
            <button
              v-for="c in categories"
              :key="c"
              type="button"
              class="filter-btn"
              :class="c === category ? 'filter-btn-active' : 'filter-btn-idle'"
              :aria-pressed="c === category"
              @click="category = c"
            >
              {{ c }}
            </button>
          </div>
        </div>

        <!-- Grid -->
        <div v-if="!skills" class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-64 animate-pulse bg-surface"></div>
        </div>
        <div v-else-if="filtered.length" class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <!-- Stagger capped at the 6th card, so a long list doesn't keep cards waiting. -->
          <AgentSkillCard
            v-for="(skill, i) in filtered"
            :key="skill.slug"
            v-reveal="Math.min(i, 5) * 70"
            v-tilt
            :skill="skill"
            :href="`/${skill.slug}`"
          />
        </div>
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
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { SKILLS_SEO } from '#shared/skills'
import { slugify } from '#shared/skillFormat'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })
useHead({ title: SKILLS_SEO.title, meta: [{ name: 'description', content: SKILLS_SEO.description }] })

const AGENTS = [
  { name: 'Claude Code', icon: 'terminal' },
  { name: 'Codex', icon: 'code' },
  { name: 'Cursor', icon: 'arrow_selector_tool' },
  { name: 'VS Code', icon: 'code_blocks' }
]

// Static text (no user input), so v-html is safe here.
const STEPS = [
  {
    title: 'Pick a skill',
    html: 'Search or browse. Each page shows the whole guide, so you can read what your agent will do before you add it.'
  },
  {
    title: 'Copy or download SKILL.md',
    html: 'Use <strong>Copy SKILL.md</strong> or <strong>Download</strong> on the skill page, or install it with the one-line command shown there.'
  },
  {
    title: 'Add it to your agent',
    html: 'Claude Code: save it as <code>.claude/skills/&lt;name&gt;/SKILL.md</code> in your project. Codex, Cursor and VS Code: put the same file in that agent\'s skills folder, or paste it into the chat.'
  }
]

const { skills, failed, load } = useAgentSkills()
load()

const retry = () => {
  skills.value = null
  load()
}

const query = ref('')
const category = ref('All')
const searchEl = ref<HTMLInputElement | null>(null)

const featured = computed(() => skills.value?.find(s => s.featured) ?? null)
const showFeatured = computed(() => !query.value.trim() && category.value === 'All')

const categories = computed(() => ['All', ...new Set((skills.value ?? []).map(s => s.category))])

const filtered = computed(() => {
  const terms = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return (skills.value ?? []).filter(s => {
    if (category.value !== 'All' && s.category !== category.value) return false
    const text = [s.title, s.slug, s.description, s.category, ...s.tags].join(' ').toLowerCase()
    return terms.every(t => text.includes(t))
  })
})

const reset = () => {
  query.value = ''
  category.value = 'All'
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
