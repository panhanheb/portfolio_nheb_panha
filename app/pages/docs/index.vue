<template>
  <div class="mx-auto w-full max-w-6xl">
    <!-- Spec sheet -->
    <section class="docs-in grid gap-10 border-b border-dashed border-line pb-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] xl:items-center">
      <div>
        <p class="docs-label">// manual<template v-if="rev"> · rev {{ rev }}</template></p>
        <h1 class="mt-4 text-5xl font-semibold tracking-tight text-on-surface sm:text-6xl">Panha Docs</h1>
        <p class="mt-5 max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
          Practical guides for the tools I build with every day: from setting up a machine to shipping
          Flutter apps, Nuxt sites and Laravel APIs on PostgreSQL and Supabase.
        </p>

        <!-- Readouts -->
        <dl class="bracketed mt-8 grid max-w-2xl grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
          <div v-for="r in readouts" :key="r.label" class="bg-background px-4 py-3">
            <dt class="docs-label">{{ r.label }}</dt>
            <dd class="mt-1 font-mono text-xl font-semibold tabular-nums text-on-surface">{{ r.value }}</dd>
          </div>
        </dl>

        <p class="mt-7 flex flex-wrap gap-x-6 gap-y-2">
          <NuxtLink v-if="first" :to="`/${first.slug}/${first.pages[0]!.slug}`" class="docs-label text-on-surface underline decoration-primary decoration-[1.5px] underline-offset-[5px] transition-colors hover:text-primary">start with the {{ first.title.toLowerCase() }} →</NuxtLink>
          <button type="button" class="docs-label transition-colors hover:text-on-surface" @click="searchOpen = true">
            <span class="text-primary">$</span> find docs <kbd class="docs-kbd ml-1">{{ shortcut }}</kbd>
          </button>
        </p>
      </div>
      <!-- Always dark, like the quickstart docked under it: the particle globe (drag turns it) -->
      <div class="flex flex-col">
        <div class="dark bracketed relative aspect-[5/4] border border-zinc-800 bg-black sm:aspect-[16/10] xl:aspect-square">
          <BackgroundsParticleGlobe />
        </div>
        <DocsQuickstart class="-mt-px" />
      </div>
    </section>

    <!-- Loading / error -->
    <div v-if="!index && !failed" class="mt-10 grid border-l border-t border-line sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      <div v-for="n in 6" :key="n" class="h-40 animate-pulse border-b border-r border-line bg-surface/50"></div>
    </div>
    <div v-else-if="failed" class="bracketed mt-10 border border-line px-6 py-12 text-center">
      <p class="text-on-surface-variant">The docs couldn't be loaded.</p>
      <button type="button" class="btn-secondary mt-4 !rounded-none" @click="loadIndex(true)">Try again</button>
    </div>

    <!-- Nothing published yet -->
    <div v-else-if="index && !index.sections.length" class="bracketed docs-in mt-10 border border-line px-6 py-14 text-center">
      <p class="docs-label">// 00 pages · nothing published yet</p>
      <p class="mt-3 text-xl font-semibold tracking-tight text-on-surface">The manual is being written</p>
      <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-on-surface-variant">
        Topics and pages appear here as soon as they're published in
        <NuxtLink to="/admin" class="font-medium text-on-surface underline decoration-primary decoration-[1.5px] underline-offset-4 transition-colors hover:text-primary">Admin → Docs</NuxtLink>.
      </p>
    </div>

    <!-- 01 ── GETTING STARTED, then its topics -->
    <section
      v-for="(section, si) in index?.sections ?? []"
      :key="section.name"
      class="docs-in mt-12"
      :style="{ '--d': `${Math.min(si, 5) * 50}ms` }"
      :aria-labelledby="`section-${si}`"
    >
      <h2 :id="`section-${si}`" class="flex items-center gap-3">
        <span class="docs-label text-on-surface">{{ pad(si + 1) }}</span>
        <span class="docs-label text-on-surface">{{ section.name }}</span>
        <span class="flex-1 border-t border-dashed border-line" aria-hidden="true"></span>
        <span class="docs-label">{{ section.topics.length }} {{ section.topics.length === 1 ? 'topic' : 'topics' }}</span>
      </h2>
      <!-- Per-cell borders, so a short last row leaves blank space, not a filled block -->
      <ul class="mt-4 grid border-l border-t border-line sm:grid-cols-2 xl:grid-cols-3">
        <li v-for="topic in section.topics" :key="topic.slug" class="border-b border-r border-line bg-background">
          <NuxtLink
            :to="`/${topic.slug}/${topic.pages[0]!.slug}`"
            class="bracketed bracketed-hover group flex h-full flex-col p-5 transition-colors hover:bg-surface"
          >
            <span class="flex items-center justify-between">
              <span class="docs-label">{{ topicNumber(topic.slug) }}</span>
              <span class="docs-label tabular-nums">{{ topic.pages.length }} pp · {{ minutesOf(topic) }} min</span>
            </span>
            <span class="mt-5 flex items-center gap-3">
              <DocsIcon :name="topic.icon" size-class="text-[26px] text-on-surface" />
              <span class="text-lg font-semibold text-on-surface">{{ topic.title }}</span>
            </span>
            <span class="mt-2 flex-1 text-sm leading-relaxed text-on-surface-variant">{{ topic.description }}</span>
            <span class="docs-label mt-5 transition-colors group-hover:text-primary">open <span class="inline-block transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span></span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { DocTopicSummary } from '#shared/docs'
import { DOCS_SEO } from '#shared/docs'
import { pad, useDocs } from '~/composables/useDocs'

definePageMeta({ layout: 'docs' })

const { index, failed, loadIndex, topics, pageCount, searchOpen, topicNumber } = useDocs()
useHead({ title: DOCS_SEO.title, meta: [{ name: 'description', content: DOCS_SEO.description }] })

const minutesOf = (t: DocTopicSummary) => t.pages.reduce((n, p) => n + (p.minutes || 0), 0)
const first = computed(() => topics.value[0] ?? null)

/** The newest page edit. */
const rev = computed(() => {
  const dates = topics.value.flatMap(t => t.pages.map(p => p.updatedAt)).filter((d): d is string => !!d).sort()
  return dates.length ? dates[dates.length - 1]!.slice(0, 10) : ''
})

const readouts = computed(() => [
  { label: 'sections', value: index.value ? pad(index.value.sections.length) : '--' },
  { label: 'topics', value: index.value ? pad(topics.value.length) : '--' },
  { label: 'pages', value: index.value ? pad(pageCount.value) : '--' },
  { label: 'read', value: index.value ? `${topics.value.reduce((n, t) => n + minutesOf(t), 0)}m` : '--' },
])

const shortcut = ref('Ctrl K')
onMounted(() => {
  loadIndex()
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) shortcut.value = '⌘K'
})
</script>
