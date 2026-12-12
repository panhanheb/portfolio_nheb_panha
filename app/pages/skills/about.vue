<template>
  <div>
    <SkillsPageHeader eyebrow="About" title="Skills from real projects, for any coding agent" lead="Nheb Panha Skills is an open registry of Agent Skills: tested guides that teach AI coding agents how to build the way I do.">
      <RegistryReadout :items="readouts" />
    </SkillsPageHeader>

    <section class="relative pb-20 pt-12 md:pb-28 md:pt-16">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <!-- Principles: three hairline cells in one bracketed panel -->
      <div class="container-page">
        <div v-reveal class="bracketed border border-line bg-card">
          <div class="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span class="docs-label">// principles</span>
            <span class="docs-label tabular-nums">{{ pad(PILLARS.length) }}</span>
          </div>
          <div class="overflow-clip">
            <div class="sk-cells md:grid-cols-3">
              <article v-for="(p, i) in PILLARS" :key="p.title" class="flex flex-col p-6">
                <p class="docs-label flex items-center gap-2">
                  <span class="text-on-surface">{{ pad(i + 1) }}</span>
                  <span class="h-px flex-1 border-t border-dotted border-on-surface-variant/40" aria-hidden="true"></span>
                  <span>{{ p.tag }}</span>
                </p>
                <h2 class="mt-4 text-lg font-semibold tracking-tight text-on-surface">{{ p.title }}</h2>
                <p class="mt-2 text-sm leading-relaxed text-on-surface-variant">{{ p.text }}</p>
              </article>
            </div>
          </div>
        </div>
      </div>

      <!-- How it works: the steps, and what the terminal shows -->
      <div class="container-page mt-16 grid gap-10 md:mt-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
        <div v-reveal>
          <p class="docs-label">// pipeline</p>
          <h2 class="mt-3 text-2xl font-semibold tracking-tight text-on-surface sm:text-3xl">How it works</h2>
          <ol class="mt-7 grid gap-6">
            <li v-for="(s, i) in FLOW" :key="s.title" class="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-4">
              <span
                v-if="i < FLOW.length - 1"
                class="absolute -bottom-6 left-[13.5px] top-7 border-l border-dashed border-line"
                aria-hidden="true"
              ></span>
              <span class="flex h-7 w-7 items-center justify-center border border-line bg-card font-mono text-[11px] font-medium text-on-surface">{{ pad(i + 1) }}</span>
              <div class="pt-0.5">
                <h3 class="font-semibold text-on-surface">{{ s.title }}</h3>
                <p class="mt-1 text-sm leading-relaxed text-on-surface-variant">{{ s.text }}</p>
              </div>
            </li>
          </ol>
        </div>

        <div v-reveal="80" class="code-surface self-start overflow-hidden">
          <div class="flex items-stretch border-b border-white/10 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
            <span class="flex items-center px-4 py-2">terminal</span>
            <span class="ml-auto flex items-center gap-2 border-l border-white/10 px-4 py-2">
              <span class="inline-block h-1.5 w-1.5 bg-emerald-400" aria-hidden="true"></span>done
            </span>
          </div>
          <pre class="overflow-x-auto p-5 font-mono text-[12px] leading-relaxed text-zinc-300 [font-variant-ligatures:none]"><span class="text-zinc-500">$</span> npx panha-skills add flutter-development
<span class="text-blue-300">?</span> Install for this project or for every project?
  <span class="text-zinc-100">1.</span> This project
<span class="text-blue-300">?</span> Install for which agents?
  <span class="text-emerald-400">◉</span> 1. Claude Code <span class="text-emerald-400">(detected)</span>
  <span class="text-emerald-400">◉</span> 3. Cursor <span class="text-emerald-400">(detected)</span>
<span class="text-blue-400">></span> Downloading flutter-development from {{ repo }}@main…
<span class="text-blue-300">i</span> Flutter Development <span class="text-zinc-500">v1.2.0 · 5 files · 21.4 KB</span>
<span class="text-emerald-400">✔</span> flutter-development <span class="text-zinc-500">v1.2.0</span> → Claude Code <span class="text-zinc-500">.claude/skills/flutter-development</span>
<span class="text-emerald-400">✔</span> flutter-development <span class="text-zinc-500">v1.2.0</span> → Cursor <span class="text-zinc-500">.cursor/skills/flutter-development</span></pre>
        </div>
      </div>

      <!-- Open source -->
      <div class="container-page mt-16 md:mt-20">
        <div v-reveal class="bracketed border border-line bg-card">
          <div class="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span class="docs-label">// open source</span>
            <span class="docs-label">license mit</span>
          </div>
          <div class="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <h2 class="text-2xl font-semibold tracking-tight text-on-surface">Open source</h2>
              <p class="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant">
                The skills live in a public GitHub repository under the MIT license, and the CLI is on npm as
                <code class="whitespace-nowrap border border-line bg-surface px-1 py-px font-mono text-[0.9em] text-on-surface">panha-skills</code>. Suggestions and new skills are welcome as pull requests.
              </p>
            </div>
            <RegistryReadout :items="SOURCE_READOUTS" class="self-start lg:self-end" />
          </div>
          <!-- Links strip: mono cells -->
          <div class="overflow-clip border-t border-line">
            <div class="sk-cells sm:grid-cols-3">
              <a :href="repoHref" target="_blank" rel="noopener" class="link-cell is-primary">
                View on GitHub <span aria-hidden="true">↗</span>
              </a>
              <NuxtLink to="/docs#publishing" class="link-cell">Publish a skill <span aria-hidden="true">→</span></NuxtLink>
              <a :href="portfolioHref" class="link-cell">About me <span aria-hidden="true">→</span></a>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AGENTS } from '#shared/agents'
import { CLI_PACKAGE, DEFAULT_SKILLS_REPO, repoUrl } from '#shared/registry'
import { SKILLS_SEO } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

definePageMeta({ layout: 'skills' })
useHead({
  title: `About · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'An open registry of Agent Skills from real projects, installable into Claude Code, Codex, Cursor, OpenCode, Copilot and Gemini CLI with one command.' }],
})

const repo = useRuntimeConfig().public.skillsRepo || DEFAULT_SKILLS_REPO
const repoHref = repoUrl(repo)
const { skills, load, portfolioUrl } = useAgentSkills()
load()
const portfolioHref = ref('/')
onMounted(() => { portfolioHref.value = portfolioUrl() })

const pad = (n: number) => String(n).padStart(2, '0')

const readouts = computed<ReadoutItem[]>(() => [
  { label: 'skills', value: skills.value ? skills.value.length : '--', live: !!skills.value?.length },
  { label: 'agents', value: AGENTS.filter(a => a.id !== 'universal').length },
  { label: 'format', value: 'SKILL.md' },
  { label: 'license', value: 'MIT' },
])
const SOURCE_READOUTS: ReadoutItem[] = [
  { label: 'repo', value: repo },
  { label: 'npm', value: CLI_PACKAGE },
]

const PILLARS = [
  { tag: 'checked', title: 'Checked on every push', text: 'Each SKILL.md is validated against the Agent Skills spec in CI, by this site, and again by the CLI before it writes a file.' },
  { tag: 'portable', title: 'One skill, every agent', text: 'Skills follow the open Agent Skills format, so the same folder works in Claude Code, Codex, Cursor, OpenCode, GitHub Copilot and Gemini CLI.' },
  { tag: 'safe', title: 'Safe to install', text: 'Files are copied, never run. Unsafe paths and file types are refused, and nothing you changed is overwritten without asking.' },
]

const FLOW = [
  { title: 'Written and tested in real projects', text: 'Each skill comes from work on production apps: Flutter, Nuxt, C++ AI and image processing.' },
  { title: 'Published on GitHub', text: 'A pull request adds or updates skills/<name>. CI validates it and rebuilds the registry index.' },
  { title: 'Listed here within a minute', text: 'The site reads the repository directly, with versions, changelogs and files.' },
  { title: 'Installed with one command', text: 'npx panha-skills add puts the skill where each of your agents looks for it, and update keeps it current.' },
]
</script>

<style scoped>
/* A link in the panel's bottom strip: a mono cell (.sk-cells draws the hairlines). */
.link-cell {
  @apply flex items-center justify-between gap-2 px-5 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-on-surface-variant transition-colors hover:bg-fill hover:text-on-surface;
}
/* The main link is inverted, like the active segment of a control. */
.link-cell.is-primary {
  @apply bg-on-surface text-background hover:bg-on-surface/85 hover:text-background;
}
</style>
