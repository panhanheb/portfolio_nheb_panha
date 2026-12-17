<template>
  <a href="#main"
     class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:text-xs focus:font-bold">
    Skip to content
  </a>
  <Header site="docs" />

  <div class="relative isolate flex min-h-screen flex-col pt-16">
    <!-- Docs home: the skills site's blueprint backdrop over the top of the page, fading out (the rulers below stay) -->
    <RegistryTechField v-if="isHome" :rulers="false" class="docs-backdrop -z-10" />
    <!-- Rulers down both edges, from md up (decoration) -->
    <DocsRuler class="left-0 hidden md:block" />
    <DocsRuler side="right" class="right-0 hidden md:block" />

    <div class="w-full flex-1 px-4 pb-16 pt-6 sm:px-6 md:px-12 lg:pt-8">
      <!-- Below lg: the contents fold into a toggle bar, next to search -->
      <div class="mb-6 lg:hidden">
        <div class="flex border border-line bg-background">
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left"
            aria-controls="docs-contents"
            :aria-expanded="contentsOpen"
            @click="contentsOpen = !contentsOpen"
          >
            <span class="docs-label shrink-0">contents</span>
            <span class="docs-label shrink-0" aria-hidden="true">·</span>
            <span class="min-w-0 truncate text-sm font-medium text-on-surface">{{ currentLabel }}</span>
            <span class="ml-auto shrink-0 pl-2 font-mono text-base leading-none text-on-surface-variant" aria-hidden="true">{{ contentsOpen ? '−' : '+' }}</span>
          </button>
          <button
            type="button"
            class="shrink-0 border-l border-line px-3 font-mono text-[13px] text-on-surface-variant transition-colors hover:text-on-surface"
            aria-label="Search documentation"
            @click="searchOpen = true"
          >
            <span class="text-primary" aria-hidden="true">$</span> find
          </button>
        </div>
        <div v-if="contentsOpen" id="docs-contents" class="mt-3">
          <DocsSidebar :search="false" @navigate="contentsOpen = false" />
        </div>
      </div>

      <div class="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside class="hidden lg:block">
          <div class="sticky top-[5.5rem] flex max-h-[calc(100vh-7rem)] flex-col">
            <DocsSidebar class="min-h-0 flex-1" />
          </div>
        </aside>
        <!-- The gutter ruler runs down between the contents and the article -->
        <main id="main" class="relative min-w-0 lg:pl-14" tabindex="-1">
          <DocsRuler class="left-3 hidden lg:block" />
          <slot />
        </main>
      </div>
    </div>

    <!-- Status strip -->
    <footer class="relative border-t border-line bg-background px-4 py-3 sm:px-6 md:px-12">
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p class="docs-label flex items-center gap-2">
          <span class="h-2 w-2 bg-primary" aria-hidden="true"></span>
          <span class="text-on-surface">panha docs</span>
          <template v-if="index">
            <span aria-hidden="true">·</span><span>{{ pageCount }} pages</span>
            <span aria-hidden="true">·</span><span>{{ index.sections.length }} sections</span>
          </template>
        </p>
        <nav class="flex flex-wrap items-center gap-x-5 gap-y-1 sm:ml-auto" aria-label="Elsewhere">
          <a :href="portfolioHref" class="docs-label transition-colors hover:text-on-surface">portfolio ↗</a>
          <a :href="skillsHref" class="docs-label transition-colors hover:text-on-surface">agent skills ↗</a>
          <a href="/sitemap.xml" class="docs-label transition-colors hover:text-on-surface">sitemap</a>
          <span class="docs-label">© {{ year }} Nheb Panha</span>
        </nav>
      </div>
    </footer>
  </div>

  <DocsSearch />
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useDocs } from '~/composables/useDocs'
import { useAgentSkills } from '~/composables/useAgentSkills'
import '~/assets/css/doc-prose.css'
import '~/assets/css/docs-ui.css'

const year = new Date().getFullYear()
useHead({ htmlAttrs: { 'data-site': 'docs' } })

const { index, pageCount, searchOpen, findTopic, portfolioUrl, loadIndex } = useDocs()
const route = useRoute()
const contentsOpen = ref(false)
watch(() => route.fullPath, () => { contentsOpen.value = false })

/** The overview (pages/docs/index.vue): no topic, and not the "not found" catch-all. */
const isHome = computed(() => !route.params.topic && !route.params.rest)

/** The mobile bar shows where you are: "Flutter / Installation". */
const currentLabel = computed(() => {
  const topic = route.params.topic ? findTopic(String(route.params.topic)) : null
  if (!topic) return 'Overview'
  const page = topic.pages.find(p => p.slug === route.params.page)
  return page && page.slug !== topic.pages[0]?.slug ? `${topic.title} / ${page.title}` : topic.title
})

const portfolioHref = ref('/')
const skillsHref = ref('/')
onMounted(() => {
  loadIndex()
  portfolioHref.value = portfolioUrl()
  skillsHref.value = useAgentSkills().skillsUrl('/')
})
</script>
