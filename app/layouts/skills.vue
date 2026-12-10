<template>
  <a href="#main"
     class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-white focus:text-xs focus:font-bold">
    Skip to content
  </a>
  <ScrollProgress />

  <header
    class="fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-300"
    :class="scrolled ? 'border-line bg-background/85 backdrop-blur-md' : 'border-transparent bg-transparent'"
  >
    <nav class="container-page flex h-16 items-center justify-between gap-4" aria-label="Main">
      <NuxtLink to="/" class="flex min-w-0 items-center gap-2.5">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <span class="material-symbols-outlined text-[19px]" aria-hidden="true">auto_awesome</span>
        </span>
        <span class="truncate text-[15px] font-semibold tracking-tight text-on-surface">
          Agent Skills
          <span class="hidden font-normal text-on-surface-variant sm:inline">by Nheb Panha</span>
        </span>
      </NuxtLink>

      <div class="flex items-center gap-1 sm:gap-2">
        <NuxtLink to="/#browse" class="hidden rounded-md px-2.5 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface md:block">
          Browse
        </NuxtLink>
        <NuxtLink to="/categories" class="hidden rounded-md px-2.5 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface md:block" active-class="!text-on-surface">
          Categories
        </NuxtLink>
        <NuxtLink to="/#how-to-use" class="hidden rounded-md px-2.5 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface lg:block">
          How to use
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
        <a
          :href="portfolioHref"
          class="flex items-center gap-1 rounded-md px-2.5 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface"
        >
          Portfolio
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_outward</span>
        </a>
        <button
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-on-surface-variant transition-colors hover:text-on-surface"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="toggleDark"
        >
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ isDark ? 'light_mode' : 'dark_mode' }}</span>
        </button>
      </div>
    </nav>
  </header>

  <main id="main" class="pt-16" tabindex="-1">
    <slot />
  </main>

  <footer class="border-t border-line bg-surface">
    <div class="container-page flex flex-col items-center justify-between gap-4 py-8 text-sm text-on-surface-variant sm:flex-row">
      <p>&copy; {{ year }} Nheb Panha. Skills are free to use and adapt.</p>
      <ul class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <li><NuxtLink to="/categories" class="transition-colors hover:text-primary">Categories</NuxtLink></li>
        <li><NuxtLink to="/#how-to-use" class="transition-colors hover:text-primary">How to use</NuxtLink></li>
        <li><a href="/sitemap.xml" class="transition-colors hover:text-primary">Sitemap</a></li>
        <li><a :href="portfolioHref" class="transition-colors hover:text-primary">Portfolio</a></li>
      </ul>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useAgentSkills } from '~/composables/useAgentSkills'

const year = new Date().getFullYear()
useHead({ htmlAttrs: { 'data-site': 'skills' } })
const { portfolioUrl } = useAgentSkills()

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
