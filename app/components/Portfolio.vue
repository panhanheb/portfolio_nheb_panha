<template>
  <section id="portfolio" class="section section-alt">
    <div ref="sectionRef" class="container-page">
      <div class="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <SectionHeading
          :eyebrow="t('projects.eyebrow')"
          :title="t('projects.title')"
          :lead="t('projects.lead')"
        />

        <!-- Libraries.dev Beam, as on the hero's "Get in touch". The label carries the input's
             rounding so the beam reads it. -->
        <BorderBeam class="block w-full md:w-72" size="md" color-variant="colorful" :strength="0.7">
          <label class="relative block w-full rounded-lg">
            <span class="sr-only">{{ t('projects.search') }}</span>
            <span class="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">search</span>
            <input v-model="searchQuery" type="search" :placeholder="t('projects.searchPlaceholder')" class="input !pl-10" />
          </label>
        </BorderBeam>
      </div>

      <!-- Category filters. The selected one sits on a Libraries.dev Metal pill: one instance
           that slides to the selected tab, since re-creating it per tab would rebuild the
           WebGL context on every click. -->
      <div ref="tabsRef" class="relative mt-10 flex flex-wrap gap-2" role="group" :aria-label="t('projects.filter')">
        <div
          v-if="pill"
          class="tab-pill pointer-events-none absolute left-0 top-0"
          :class="{ 'tab-pill-moves': pillPlaced }"
          aria-hidden="true"
          :style="{ transform: `translate(${pill.x}px, ${pill.y}px)` }"
        >
          <MetalFx>
            <span class="block rounded-full border border-on-surface/50 bg-background" :style="{ width: `${pill.w}px`, height: `${pill.h}px` }" />
          </MetalFx>
        </div>
        <button
          v-for="cat in categories"
          :key="cat"
          class="filter-btn relative"
          :class="selectedCategory === cat ? 'filter-btn-metal' : 'filter-btn-idle'"
          :aria-pressed="selectedCategory === cat"
          @click="selectedCategory = cat"
        >
          {{ cat === 'All' ? t('projects.all') : cat }}
        </button>
      </div>

      <!-- Grid -->
      <div v-if="filteredProjects.length" class="mt-8 grid gap-5 md:grid-cols-2">
        <article
          v-for="(project, index) in filteredProjects"
          :key="project.id || index"
          class="project-card reveal group relative flex flex-col overflow-hidden rounded-3xl border border-line bg-background p-6 sm:p-7"
          :class="{ 'reveal-hidden': !isVisible }"
          :style="{ transitionDelay: `${Math.min(index, 5) * 70}ms` }"
        >
          <!-- Soft accent wash, one continuous surface (no split header) -->
          <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-primary/[0.06] to-transparent"></div>

          <!-- Logo + title -->
          <div class="relative flex items-start gap-4">
            <div class="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-white shadow-md shadow-black/10 ring-1 ring-black/5 dark:ring-white/10">
              <img v-if="project.logo" :src="project.logo" :alt="`${project.title} logo`" class="h-full w-full object-cover" loading="lazy" width="64" height="64" />
              <div v-else class="flex h-full w-full items-center justify-center bg-surface">
                <Icon :name="project.icon" class="text-3xl" />
              </div>
            </div>
            <div class="min-w-0 flex-1 pt-1">
              <div class="flex items-center justify-between gap-2">
                <p class="truncate text-xs font-semibold uppercase tracking-wider text-primary">{{ project.category }}</p>
                <span v-if="project.status" class="shrink-0 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant">
                  {{ project.status }}
                </span>
              </div>
              <h3 class="mt-1.5 text-xl font-semibold leading-snug tracking-tight text-on-surface">{{ project.title }}</h3>
            </div>
          </div>

          <p class="relative mt-5 line-clamp-3 text-[15px] leading-relaxed text-on-surface-variant">{{ project.description }}</p>

          <div class="relative mb-6 mt-5 flex flex-wrap gap-2">
            <span v-for="tech in project.tags" :key="tech.name" class="chip !rounded-full !px-3">
              <Icon :name="tech.icon" class="text-xs" />
              {{ tech.name }}
            </span>
          </div>

          <!-- Footer: always at the bottom so every card lines up -->
          <div class="relative mt-auto flex items-center justify-between border-t border-line/70 pt-5">
            <button
              class="inline-flex items-center gap-1.5 text-sm font-medium text-primary after:absolute after:inset-0 after:content-[''] focus:outline-none"
              :aria-label="t('projects.viewDetailsFor', { title: project.title })"
              @click="activeModalProject = project"
            >
              {{ t('projects.viewDetails') }}
            </button>
            <span aria-hidden="true" class="flex h-9 w-9 items-center justify-center rounded-full border border-line text-on-surface-variant transition-colors duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-white dark:group-hover:text-zinc-950">
              <span class="material-symbols-outlined text-[18px]">arrow_outward</span>
            </span>
          </div>
        </article>
      </div>

      <!-- Empty state -->
      <div v-else class="card mt-8 flex flex-col items-center px-6 py-14 text-center">
        <span class="material-symbols-outlined text-4xl text-on-surface-variant">search_off</span>
        <h3 class="mt-3 text-base font-semibold text-on-surface">{{ t('projects.emptyTitle') }}</h3>
        <p class="mt-1 text-sm text-on-surface-variant">{{ t('projects.emptyBody') }}</p>
        <button class="btn-secondary mt-6" @click="resetFilters">{{ t('projects.clear') }}</button>
      </div>
    </div>

    <!-- Details dialog -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="activeModalProject" class="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" @click="activeModalProject = null"></div>

          <div
            role="dialog"
            aria-modal="true"
            :aria-label="activeModalProject.title"
            class="card relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 shadow-2xl sm:p-8"
          >
            <button
              class="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface hover:text-on-surface"
              :aria-label="t('projects.close')"
              @click="activeModalProject = null"
            >
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>

            <div class="flex items-center gap-4 pr-10">
              <div v-if="activeModalProject.logo" class="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-line bg-zinc-950">
                <img :src="activeModalProject.logo" :alt="`${activeModalProject.title} logo`" class="h-full w-full object-cover" width="56" height="56" />
              </div>
              <div v-else class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-line bg-surface">
                <Icon :name="activeModalProject.icon" class="text-3xl" />
              </div>
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-primary">{{ activeModalProject.category }}</p>
                <h3 class="mt-1 text-xl font-semibold text-on-surface">{{ activeModalProject.title }}</h3>
              </div>
            </div>

            <p class="mt-6 text-[15px] leading-relaxed text-on-surface-variant">{{ activeModalProject.description }}</p>

            <h4 class="mt-6 text-sm font-semibold text-on-surface">{{ t('projects.builtWith') }}</h4>
            <div class="mt-3 flex flex-wrap gap-2">
              <span v-for="tech in activeModalProject.tags" :key="tech.name" class="chip !text-sm">
                <Icon :name="tech.icon" class="text-base" />
                {{ tech.name }}
              </span>
            </div>

            <div class="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
              <a v-if="isRealLink(activeModalProject.demo_url) && activeModalProject.demo_url !== activeModalProject.github_url"
                 :href="activeModalProject.demo_url" target="_blank" rel="noopener noreferrer" class="btn-primary">
                <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                {{ t('projects.liveDemo') }}
              </a>
              <a v-if="isRealLink(activeModalProject.github_url)"
                 :href="activeModalProject.github_url" target="_blank" rel="noopener noreferrer" class="btn-secondary">
                <Icon name="mdi:github" class="text-lg" />
                {{ t('projects.sourceCode') }}
              </a>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useScrollAnimate } from '~/composables/useScrollAnimate'
import { useSupabase, type ProjectItem } from '~/composables/useSupabase'
import { useI18n } from '~/composables/useI18n'

const { sectionRef, isVisible } = useScrollAnimate(0.05)
const { fetchProjects } = useSupabase()
const { t } = useI18n()

const projectsList = ref<ProjectItem[]>([])
const searchQuery = ref('')
const selectedCategory = ref('All')
const activeModalProject = ref<ProjectItem | null>(null)

const isRealLink = (url?: string) => Boolean(url && url !== '#' && url.startsWith('http'))

const categories = computed(() => ['All', ...new Set(projectsList.value.map(p => p.category))])

const filteredProjects = computed(() => {
  const query = searchQuery.value.toLowerCase().trim()
  return projectsList.value.filter(project => {
    if (selectedCategory.value !== 'All' && project.category !== selectedCategory.value) return false
    if (!query) return true
    return [project.title, project.category, project.description, ...project.tags.map(t => t.name)]
      .some(text => text.toLowerCase().includes(query))
  })
})

const resetFilters = () => {
  searchQuery.value = ''
  selectedCategory.value = 'All'
}

// The metal pill follows the selected tab: its box, relative to the tab row.
const tabsRef = ref<HTMLElement | null>(null)
const pill = ref<{ x: number, y: number, w: number, h: number } | null>(null)
const pillPlaced = ref(false)
const placePill = () => {
  const tab = tabsRef.value?.querySelector<HTMLElement>('button[aria-pressed="true"]')
  if (!tab) {
    pill.value = null
    return
  }
  pill.value = { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight }
  // Slide only from the second placement on, so the pill does not fly in from the corner.
  if (!pillPlaced.value) requestAnimationFrame(() => { pillPlaced.value = true })
}
// Tabs change width with the language and wrap with the viewport.
let tabsResizer: ResizeObserver | null = null
const observeTabs = () => {
  if (!tabsResizer || !tabsRef.value) return
  tabsResizer.disconnect()
  tabsResizer.observe(tabsRef.value)
  for (const tab of tabsRef.value.querySelectorAll('button')) tabsResizer.observe(tab)
}
watch([selectedCategory, categories], async () => {
  await nextTick()
  observeTabs()
  placePill()
})

// Close with Escape and lock page scroll while the dialog is open.
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') activeModalProject.value = null
}
watch(activeModalProject, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
  tabsResizer?.disconnect()
})

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  tabsResizer = new ResizeObserver(placePill)
  observeTabs()
  placePill()
  const res = await fetchProjects()
  projectsList.value = res.projects
})
</script>

<style scoped>
/* One smooth surface: soft border glow on hover (keeps the scroll fade-in). */
.project-card {
  transition:
    opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.3s ease,
    box-shadow 0.3s ease;
}
.project-card:hover {
  border-color: rgb(var(--accent-rgb) / 0.4);
  box-shadow: 0 12px 32px -16px rgb(var(--accent-rgb) / 0.35);
}

.tab-pill-moves {
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  .tab-pill-moves {
    transition: none;
  }
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
