<template>
  <a href="#main"
     class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-white focus:text-xs focus:font-bold">
    Skip to content
  </a>
  <Header site="docs" />

  <!-- Soft lavender backdrop with two waves, as in the design. -->
  <div class="docs-backdrop pointer-events-none fixed inset-0 -z-10" aria-hidden="true"></div>

  <div class="mx-auto w-full max-w-[100rem] px-3 pb-10 pt-[4.75rem] sm:px-5 lg:px-6">
    <!-- Below lg: open the sidebar as a drawer, or search. -->
    <div class="mb-3 flex items-center gap-2 lg:hidden">
      <button
        type="button"
        class="flex h-11 flex-1 items-center gap-2 rounded-xl border border-line bg-background/90 px-3 text-sm font-medium text-on-surface shadow-sm backdrop-blur"
        aria-controls="docs-drawer"
        :aria-expanded="drawerOpen"
        @click="drawerOpen = true"
      >
        <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">menu_book</span>
        <span class="truncate">{{ currentLabel }}</span>
        <span class="material-symbols-outlined ml-auto text-[20px] text-on-surface-variant" aria-hidden="true">unfold_more</span>
      </button>
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-background/90 text-on-surface-variant shadow-sm backdrop-blur"
        aria-label="Search documentation"
        @click="searchOpen = true"
      >
        <span class="material-symbols-outlined text-[20px]" aria-hidden="true">search</span>
      </button>
    </div>

    <div class="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-5 xl:grid-cols-[19rem_minmax(0,1fr)]">
      <aside class="hidden lg:block">
        <div class="docs-panel sticky top-[4.75rem] h-[calc(100vh-6rem)] p-4">
          <DocsSidebar />
        </div>
      </aside>
      <main id="main" class="min-w-0" tabindex="-1">
        <slot />
      </main>
    </div>

    <footer class="mt-10 flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-on-surface-variant">
      <p>&copy; {{ year }} Nheb Panha · Panha Docs</p>
      <nav class="flex items-center gap-4" aria-label="Elsewhere">
        <a :href="portfolioHref" class="hover:text-primary">Portfolio</a>
        <a :href="skillsHref" class="hover:text-primary">Agent skills</a>
        <a href="/sitemap.xml" class="hover:text-primary">Sitemap</a>
      </nav>
    </footer>
  </div>

  <!-- Drawer (below lg) -->
  <Transition name="docs-drawer">
    <div v-if="drawerOpen" class="fixed inset-0 z-[110] lg:hidden">
      <div class="absolute inset-0 bg-zinc-950/40 backdrop-blur-sm" @click="drawerOpen = false"></div>
      <div id="docs-drawer" role="dialog" aria-modal="true" aria-label="Documentation" class="drawer-panel absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-background p-4 shadow-2xl">
        <button
          type="button"
          class="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface"
          aria-label="Close"
          @click="drawerOpen = false"
        >
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
        <DocsSidebar class="min-h-0 flex-1" @navigate="drawerOpen = false" />
      </div>
    </div>
  </Transition>

  <DocsSearch />
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDocs } from '~/composables/useDocs'
import { useAgentSkills } from '~/composables/useAgentSkills'
import '~/assets/css/doc-prose.css'

const year = new Date().getFullYear()
useHead({ htmlAttrs: { 'data-site': 'docs' } })

const { searchOpen, findTopic, portfolioUrl, loadIndex } = useDocs()
const route = useRoute()
const drawerOpen = ref(false)
watch(() => route.fullPath, () => { drawerOpen.value = false })
watch(drawerOpen, (open) => { document.body.style.overflow = open ? 'hidden' : '' })

/** The mobile bar shows where you are: "Flutter · Installation". */
const currentLabel = computed(() => {
  const topic = route.params.topic ? findTopic(String(route.params.topic)) : null
  if (!topic) return 'Browse the docs'
  const page = topic.pages.find(p => p.slug === route.params.page)
  return page && page.slug !== topic.pages[0]?.slug ? `${topic.title} · ${page.title}` : topic.title
})

const portfolioHref = ref('/')
const skillsHref = ref('/')
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && drawerOpen.value) drawerOpen.value = false
}
onMounted(() => {
  loadIndex()
  portfolioHref.value = portfolioUrl()
  skillsHref.value = useAgentSkills().skillsUrl('/')
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<style>
/* The docs site's pages move between documents; a smooth scroll to the top is slow there. */
html[data-site='docs'] {
  scroll-behavior: auto;
  scroll-padding-top: 5.5rem;
}
html[data-site='docs'] body {
  background: rgb(var(--surface-rgb));
}

/* A white (dark: near-black) rounded panel, as in the design. */
.docs-panel {
  @apply rounded-3xl border border-line/80 bg-background/85 shadow-[0_8px_30px_-12px_rgb(var(--accent-rgb)/0.18)] backdrop-blur-xl;
}

.docs-backdrop {
  background:
    radial-gradient(60rem 30rem at 85% -10%, rgb(var(--accent-rgb) / 0.14), transparent 70%),
    radial-gradient(50rem 28rem at -10% 110%, rgb(var(--accent-rgb) / 0.12), transparent 70%),
    rgb(var(--surface-rgb));
}
.docs-backdrop::before,
.docs-backdrop::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  filter: blur(2px);
  background: linear-gradient(135deg, rgb(var(--accent-rgb) / 0.10), rgb(var(--accent-rgb) / 0.02));
}
.docs-backdrop::before {
  width: 42rem;
  height: 18rem;
  left: -14rem;
  top: -6rem;
  transform: rotate(-12deg);
}
.docs-backdrop::after {
  width: 46rem;
  height: 20rem;
  right: -16rem;
  bottom: -9rem;
  transform: rotate(-18deg);
}

.docs-drawer-enter-active,
.docs-drawer-leave-active {
  transition: opacity 0.2s ease;
}
.docs-drawer-enter-active .drawer-panel,
.docs-drawer-leave-active .drawer-panel {
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}
.docs-drawer-enter-from,
.docs-drawer-leave-to {
  opacity: 0;
}
.docs-drawer-enter-from .drawer-panel,
.docs-drawer-leave-to .drawer-panel {
  transform: translateX(-100%);
}
</style>
