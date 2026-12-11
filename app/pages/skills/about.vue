<template>
  <div>
    <SkillsPageHeader eyebrow="About" title="Skills from real projects, for any coding agent" lead="Nheb Panha Skills is an open registry of Agent Skills: tested guides that teach AI coding agents how to build the way I do." />

    <section class="pb-20 md:pb-28">
      <div class="container-page grid gap-6 md:grid-cols-3">
        <article v-for="(p, i) in PILLARS" :key="p.title" v-reveal="i * 70" class="card p-6">
          <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <span class="material-symbols-outlined text-[22px]" aria-hidden="true">{{ p.icon }}</span>
          </span>
          <h2 class="mt-4 font-semibold text-on-surface">{{ p.title }}</h2>
          <p class="mt-2 text-sm leading-relaxed text-on-surface-variant">{{ p.text }}</p>
        </article>
      </div>

      <div class="container-page mt-16 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div v-reveal>
          <h2 class="text-2xl font-semibold tracking-tight text-on-surface">How it works</h2>
          <ol class="mt-6 grid gap-5">
            <li v-for="(s, i) in FLOW" :key="s.title" class="flex gap-4">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line font-mono text-sm text-on-surface">{{ i + 1 }}</span>
              <div>
                <h3 class="font-medium text-on-surface">{{ s.title }}</h3>
                <p class="mt-1 text-sm leading-relaxed text-on-surface-variant">{{ s.text }}</p>
              </div>
            </li>
          </ol>
        </div>

        <div v-reveal="80" class="code-surface self-start overflow-hidden">
          <div class="flex items-center gap-2 border-b border-white/10 px-5 py-3">
            <span class="h-2.5 w-2.5 rounded-full bg-white/15"></span>
            <span class="h-2.5 w-2.5 rounded-full bg-white/15"></span>
            <span class="h-2.5 w-2.5 rounded-full bg-white/15"></span>
            <span class="ml-2 font-mono text-xs text-zinc-400">terminal</span>
          </div>
          <pre class="overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed"><span class="text-zinc-500">$</span> npx panha-skills add flutter-development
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

      <div class="container-page mt-16">
        <div v-reveal class="card flex flex-col items-start gap-6 p-8 sm:flex-row sm:items-center">
          <div class="flex-1">
            <h2 class="text-xl font-semibold tracking-tight text-on-surface">Open source</h2>
            <p class="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant">
              The skills live in a public GitHub repository under the MIT license, and the CLI is on npm as
              <code class="font-mono text-on-surface">panha-skills</code>. Suggestions and new skills are welcome as pull requests.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a :href="repoHref" target="_blank" rel="noopener" class="btn-primary">View on GitHub</a>
            <NuxtLink to="/docs#publishing" class="btn-secondary">Publish a skill</NuxtLink>
            <a :href="portfolioHref" class="btn-secondary">About me</a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { DEFAULT_SKILLS_REPO, repoUrl } from '#shared/registry'
import { SKILLS_SEO } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })
useHead({
  title: `About · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'An open registry of Agent Skills from real projects, installable into Claude Code, Codex, Cursor, OpenCode, Copilot and Gemini CLI with one command.' }],
})

const repo = useRuntimeConfig().public.skillsRepo || DEFAULT_SKILLS_REPO
const repoHref = repoUrl(repo)
const { portfolioUrl } = useAgentSkills()
const portfolioHref = ref('/')
onMounted(() => { portfolioHref.value = portfolioUrl() })

const PILLARS = [
  { icon: 'verified', title: 'Checked on every push', text: 'Each SKILL.md is validated against the Agent Skills spec in CI, by this site, and again by the CLI before it writes a file.' },
  { icon: 'hub', title: 'One skill, every agent', text: 'Skills follow the open Agent Skills format, so the same folder works in Claude Code, Codex, Cursor, OpenCode, GitHub Copilot and Gemini CLI.' },
  { icon: 'shield_lock', title: 'Safe to install', text: 'Files are copied, never run. Unsafe paths and file types are refused, and nothing you changed is overwritten without asking.' },
]

const FLOW = [
  { title: 'Written and tested in real projects', text: 'Each skill comes from work on production apps: Flutter, Nuxt, C++ AI and image processing.' },
  { title: 'Published on GitHub', text: 'A pull request adds or updates skills/<name>. CI validates it and rebuilds the registry index.' },
  { title: 'Listed here within a minute', text: 'The site reads the repository directly, with versions, changelogs and files.' },
  { title: 'Installed with one command', text: 'npx panha-skills add puts the skill where each of your agents looks for it, and update keeps it current.' },
]
</script>
