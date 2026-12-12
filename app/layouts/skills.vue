<template>
  <a href="#main"
     class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:text-xs focus:font-bold">
    Skip to content
  </a>

  <!-- Top bar: one square glass bar centered at the top, numbered links, then the tools. -->
  <header class="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:pt-4">
    <div class="pointer-events-auto w-full max-w-max">
      <nav class="glass bracketed flex h-12 items-stretch shadow-lg shadow-black/5" aria-label="Main">
        <span class="sr-only">Nheb Panha Skills</span>
        <!-- Phone: menu toggle and the current page -->
        <button
          type="button"
          class="sk-nav-link flex border-r border-line md:hidden"
          :aria-expanded="menuOpen"
          aria-controls="mobile-menu"
          @click="menuOpen = !menuOpen"
        >
          <span class="font-mono text-base leading-none" aria-hidden="true">{{ menuOpen ? '×' : '≡' }}</span>
          menu
        </button>
        <NuxtLink
          v-for="(l, i) in NAV"
          :key="l.to"
          :to="l.to"
          class="sk-nav-link hidden md:flex"
          :class="{ 'is-current': isCurrent(l.to) }"
          :aria-current="isCurrent(l.to) ? 'page' : undefined"
        >
          <span class="text-on-surface-variant/60">{{ String(i + 1).padStart(2, '0') }}</span>{{ l.label }}
        </NuxtLink>
        <span class="sk-nav-link pointer-events-none flex md:hidden" aria-hidden="true">
          <span class="text-on-surface-variant/60">{{ current.n }}</span><span class="text-on-surface">{{ current.label }}</span>
        </span>

        <span class="mx-1 my-3 w-px bg-line" aria-hidden="true"></span>

        <div class="flex items-center gap-1 pr-1.5">
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center text-on-surface-variant transition-colors hover:bg-fill hover:text-on-surface"
            :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
            :title="isDark ? 'Light theme' : 'Dark theme'"
            @click="toggleDark"
          >
            <span class="material-symbols-outlined text-[19px]" aria-hidden="true">{{ isDark ? 'light_mode' : 'dark_mode' }}</span>
          </button>
          <a
            :href="repoHref"
            target="_blank"
            rel="noopener"
            class="hidden h-9 w-9 items-center justify-center text-on-surface-variant transition-colors hover:bg-fill hover:text-on-surface sm:flex"
            aria-label="Skills on GitHub"
            title="Skills on GitHub"
          >
            <svg viewBox="0 0 16 16" class="h-[17px] w-[17px]" fill="currentColor" aria-hidden="true"><path :d="GITHUB_PATH" /></svg>
          </a>
          <RegistryUserMenu />
        </div>
      </nav>

      <div v-if="menuOpen" id="mobile-menu" class="glass bracketed mt-2 md:hidden">
        <NuxtLink
          v-for="(l, i) in [...NAV, { to: '/dashboard', label: 'Dashboard' }]"
          :key="l.to"
          :to="l.to"
          class="flex items-center gap-3 border-b border-line px-4 py-3 font-mono text-[12px] uppercase tracking-[0.12em] text-on-surface-variant last:border-b-0 hover:bg-fill hover:text-on-surface"
          :class="{ '!text-on-surface bg-fill': isCurrent(l.to) }"
          @click="menuOpen = false"
        >
          <span class="text-on-surface-variant/60">{{ String(i + 1).padStart(2, '0') }}</span>{{ l.label }}
        </NuxtLink>
        <a :href="portfolioHref" class="flex items-center gap-3 px-4 py-3 font-mono text-[12px] uppercase tracking-[0.12em] text-on-surface-variant hover:bg-fill hover:text-on-surface">
          <span class="text-on-surface-variant/60">{{ String(NAV.length + 2).padStart(2, '0') }}</span>Portfolio ↗
        </a>
      </div>
    </div>
  </header>

  <main id="main" class="pt-20" tabindex="-1">
    <slot />
  </main>

  <footer class="relative overflow-hidden border-t border-line bg-background">
    <DocsRuler class="left-0 hidden md:block" />
    <DocsRuler side="right" class="right-0 hidden md:block" />

    <div class="container-page relative pt-16">
      <!-- Closing command -->
      <div class="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div class="max-w-xl">
          <p class="docs-label">// eof</p>
          <p class="mt-3 text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl">Start with one command.</p>
          <div class="code-surface mt-6 flex items-center">
            <code class="min-w-0 flex-1 truncate px-4 py-3 font-mono text-[13px] text-zinc-200"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ FOOTER_COMMAND }}</code>
            <button
              type="button"
              class="h-full shrink-0 self-stretch border-l border-white/10 px-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
              :aria-label="clip.copied.value === 'footer' ? 'Copied' : `Copy: ${FOOTER_COMMAND}`"
              @click="clip.copy(FOOTER_COMMAND, 'footer')"
            >
              {{ clip.copied.value === 'footer' ? 'OK' : 'copy' }}
            </button>
          </div>
        </div>
        <div class="flex flex-wrap gap-3">
          <NuxtLink to="/docs" class="btn-primary">Read the docs <span aria-hidden="true">→</span></NuxtLink>
          <a :href="repoHref" target="_blank" rel="noopener" class="btn-secondary">
            <svg viewBox="0 0 16 16" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path :d="GITHUB_PATH" /></svg>
            GitHub
          </a>
        </div>
      </div>

      <!-- Link grid -->
      <div class="sk-grid bracketed mt-14 sm:grid-cols-3">
        <nav aria-labelledby="footer-site">
          <p id="footer-site" class="docs-label border-b border-dashed border-line px-5 py-3">[01] site</p>
          <ul class="grid gap-2.5 p-5 text-sm">
            <li v-for="l in [...NAV, { to: '/dashboard', label: 'Dashboard' }]" :key="l.to">
              <NuxtLink :to="l.to" class="text-on-surface-variant transition-colors hover:text-on-surface">{{ l.label }}</NuxtLink>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-source">
          <p id="footer-source" class="docs-label border-b border-dashed border-line px-5 py-3">[02] source</p>
          <ul class="grid gap-2.5 p-5 text-sm">
            <li>
              <a :href="repoHref" target="_blank" rel="noopener" class="group inline-flex items-baseline gap-2 text-on-surface-variant transition-colors hover:text-on-surface">
                Skills repository <span aria-hidden="true">↗</span>
                <span class="hidden font-mono text-[11px] text-on-surface-variant/70 xl:inline">{{ repo }}</span>
              </a>
            </li>
            <li><NuxtLink to="/docs#cli" class="text-on-surface-variant transition-colors hover:text-on-surface">The panha-skills CLI</NuxtLink></li>
            <li><a href="/sitemap.xml" class="text-on-surface-variant transition-colors hover:text-on-surface">Sitemap</a></li>
          </ul>
        </nav>
        <div>
          <p class="docs-label border-b border-dashed border-line px-5 py-3">[03] created by</p>
          <a :href="portfolioHref" rel="author" class="group flex items-center gap-4 p-5">
            <span class="bracketed shrink-0 p-1">
              <img src="/image/panha_avatar.jpg" alt="" width="48" height="48" loading="lazy" class="h-12 w-12 object-cover grayscale transition duration-300 group-hover:grayscale-0" />
            </span>
            <span class="min-w-0">
              <span class="block font-semibold text-on-surface">Nheb Panha</span>
              <span class="block text-sm text-on-surface-variant">Writes the skills from real projects</span>
              <span class="mt-1 block font-mono text-[11px] text-on-surface-variant transition-colors group-hover:text-on-surface">portfolio ↗</span>
            </span>
          </a>
        </div>
      </div>

      <!-- Status strip -->
      <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-6">
        <p class="docs-label flex flex-wrap items-center gap-2">
          <span class="sk-status" aria-hidden="true"></span>
          <span class="text-on-surface">{{ CLI_PACKAGE }}</span>
          <template v-if="skillCount !== null"><span aria-hidden="true">·</span><span>skills {{ skillCount }}</span></template>
          <span aria-hidden="true">·</span><span>license MIT</span>
        </p>
        <p class="docs-label">© {{ year }} Nheb Panha</p>
      </div>
    </div>

    <!-- Wordmark along the bottom edge, partly cropped -->
    <p class="pointer-events-none -mb-[0.22em] select-none whitespace-nowrap text-center font-mono font-bold uppercase leading-none tracking-tighter text-fill [font-size:clamp(3.5rem,13vw,14rem)]" aria-hidden="true">
      panha.skills
    </p>
  </footer>

  <RegistryScrollTop />
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CLI_PACKAGE, DEFAULT_SKILLS_REPO, repoUrl } from '#shared/registry'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useClipboard } from '~/composables/useClipboard'
import '~/assets/css/docs-ui.css'
import '~/assets/css/skills-ui.css'

const year = new Date().getFullYear()
useHead({
  htmlAttrs: { 'data-site': 'skills' },
  link: [{ rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap' }]
})
const { skills, portfolioUrl } = useAgentSkills()
const skillCount = computed(() => (skills.value?.length ? skills.value.length : null))

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/search', label: 'Search' },
  { to: '/docs', label: 'Docs' },
  { to: '/about', label: 'About' },
]
const GITHUB_PATH = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z'
const FOOTER_COMMAND = `npx ${CLI_PACKAGE} list`

const repo = useRuntimeConfig().public.skillsRepo || DEFAULT_SKILLS_REPO
const repoHref = repoUrl(repo)
const route = useRoute()
const menuOpen = ref(false)
watch(() => route.fullPath, () => { menuOpen.value = false })

/** Home is current only on "/"; the others on their page and below it. */
const isCurrent = (to: string) => (to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`))
const current = computed(() => {
  const i = NAV.findIndex(l => isCurrent(l.to))
  return i < 0 ? { n: '··', label: route.path.startsWith('/dashboard') ? 'Dashboard' : 'Skill' } : { n: String(i + 1).padStart(2, '0'), label: NAV[i]!.label }
})

// "OK" for 2s after copying.
const clip = useClipboard(2000)

const portfolioHref = ref('/')
const isDark = ref(false)

const toggleDark = () => {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  try { localStorage.setItem('theme', isDark.value ? 'dark' : 'light') } catch {}
}

onMounted(() => {
  portfolioHref.value = portfolioUrl()
  // The theme class was already applied by the inline script in nuxt.config.ts.
  isDark.value = document.documentElement.classList.contains('dark')
})
</script>

<style>
/* The portfolio is one long page and scrolls smoothly; this site changes pages, where a
   smooth scroll back to the top from deep in a guide is slow and jumpy. */
html[data-site='skills'] {
  scroll-behavior: auto;
}
</style>
