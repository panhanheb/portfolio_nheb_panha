<template>
  <a href="#main"
     class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-white focus:text-xs focus:font-bold">
    Skip to content
  </a>
  <ScrollProgress />

  <header
    class="fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300"
    :class="scrolled || menuOpen ? 'border-line/70 bg-background/75 backdrop-blur-xl backdrop-saturate-150' : 'border-transparent bg-transparent'"
  >
    <nav class="container-page flex h-16 items-center justify-between gap-4" aria-label="Main">
      <NuxtLink to="/" class="flex min-w-0 items-center gap-2.5">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-on-surface text-background">
          <span class="material-symbols-outlined text-[19px]" aria-hidden="true">terminal</span>
        </span>
        <span class="truncate text-[15px] font-semibold tracking-tight text-on-surface">
          Nheb Panha <span class="text-primary">Skills</span>
        </span>
      </NuxtLink>

      <div class="flex items-center gap-1 sm:gap-2">
        <NuxtLink
          v-for="l in NAV"
          :key="l.to"
          :to="l.to"
          class="hidden rounded-md px-2.5 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface md:block"
          active-class="!text-on-surface"
        >
          {{ l.label }}
        </NuxtLink>
        <NuxtLink
          to="/search"
          class="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface hover:text-on-surface"
          active-class="!text-primary"
          aria-label="Search skills"
          title="Search skills"
        >
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">search</span>
        </NuxtLink>
        <button
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-on-surface-variant transition-colors hover:text-on-surface"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="toggleDark"
        >
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ isDark ? 'light_mode' : 'dark_mode' }}</span>
        </button>
        <RegistryUserMenu />
        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:text-on-surface md:hidden"
          :aria-expanded="menuOpen"
          aria-controls="mobile-menu"
          :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
          @click="menuOpen = !menuOpen"
        >
          <span class="material-symbols-outlined text-[22px]" aria-hidden="true">{{ menuOpen ? 'close' : 'menu' }}</span>
        </button>
      </div>
    </nav>
    <div v-if="menuOpen" id="mobile-menu" class="container-page border-t border-line/70 pb-4 pt-2 md:hidden">
      <NuxtLink
        v-for="l in [...NAV, { to: '/dashboard', label: 'Dashboard' }]"
        :key="l.to"
        :to="l.to"
        class="block rounded-md px-2 py-2.5 text-[15px] font-medium text-on-surface-variant hover:text-on-surface"
        active-class="!text-on-surface"
        @click="menuOpen = false"
      >
        {{ l.label }}
      </NuxtLink>
      <a :href="portfolioHref" class="flex items-center gap-1 rounded-md px-2 py-2.5 text-[15px] font-medium text-on-surface-variant hover:text-on-surface">
        Portfolio <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_outward</span>
      </a>
    </div>
  </header>

  <main id="main" class="pt-16" tabindex="-1">
    <slot />
  </main>

  <footer class="border-t border-line bg-surface">
    <div class="container-page grid gap-8 py-10 text-sm text-on-surface-variant sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
      <div>
        <p class="font-semibold text-on-surface">Nheb Panha <span class="text-primary">Skills</span></p>
        <p class="mt-2 max-w-xs leading-relaxed">Agent Skills for Claude Code, Codex, Cursor and more. Open source, checked on every push.</p>
        <p class="mt-4 font-mono text-xs text-on-surface">npx panha-skills list</p>
      </div>
      <nav aria-label="Registry">
        <p class="font-medium text-on-surface">Registry</p>
        <ul class="mt-3 grid gap-2">
          <li><NuxtLink to="/" class="hover:text-primary">All skills</NuxtLink></li>
          <li><NuxtLink to="/categories" class="hover:text-primary">Categories</NuxtLink></li>
          <li><NuxtLink to="/search" class="hover:text-primary">Search</NuxtLink></li>
        </ul>
      </nav>
      <nav aria-label="Developers">
        <p class="font-medium text-on-surface">Developers</p>
        <ul class="mt-3 grid gap-2">
          <li><NuxtLink to="/docs" class="hover:text-primary">Docs and CLI</NuxtLink></li>
          <li><NuxtLink to="/dashboard" class="hover:text-primary">Dashboard</NuxtLink></li>
          <li><a :href="repoHref" target="_blank" rel="noopener" class="hover:text-primary">GitHub</a></li>
        </ul>
      </nav>
      <nav aria-label="About">
        <p class="font-medium text-on-surface">About</p>
        <ul class="mt-3 grid gap-2">
          <li><NuxtLink to="/about" class="hover:text-primary">About the registry</NuxtLink></li>
          <li><a :href="portfolioHref" class="hover:text-primary">Portfolio</a></li>
          <li><a href="/sitemap.xml" class="hover:text-primary">Sitemap</a></li>
        </ul>
      </nav>
    </div>
    <div class="container-page border-t border-line py-5 text-xs text-on-surface-variant">
      &copy; {{ year }} Nheb Panha. Skills are MIT licensed unless their page says otherwise.
    </div>
  </footer>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { DEFAULT_SKILLS_REPO, repoUrl } from '#shared/registry'
import { useAgentSkills } from '~/composables/useAgentSkills'

const year = new Date().getFullYear()
useHead({ htmlAttrs: { 'data-site': 'skills' } })
const { portfolioUrl } = useAgentSkills()

const NAV = [
  { to: '/categories', label: 'Categories' },
  { to: '/docs', label: 'Docs' },
  { to: '/about', label: 'About' },
]
const repoHref = repoUrl(useRuntimeConfig().public.skillsRepo || DEFAULT_SKILLS_REPO)
const route = useRoute()
const menuOpen = ref(false)
watch(() => route.fullPath, () => { menuOpen.value = false })

const portfolioHref = ref('/')
const isDark = ref(false)
const scrolled = ref(false)

const toggleDark = () => {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  try { localStorage.setItem('theme', isDark.value ? 'dark' : 'light') } catch {}
}

const onScroll = () => {
  const s = window.scrollY > 8
  if (scrolled.value !== s) scrolled.value = s
}

onMounted(() => {
  portfolioHref.value = portfolioUrl()
  // The theme class was already applied by the inline script in nuxt.config.ts.
  isDark.value = document.documentElement.classList.contains('dark')
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})

onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<style>
/* The portfolio is one long page and scrolls smoothly; this site changes pages, where a
   smooth scroll back to the top from deep in a guide is slow and jumpy. */
html[data-site='skills'] {
  scroll-behavior: auto;
}
</style>
