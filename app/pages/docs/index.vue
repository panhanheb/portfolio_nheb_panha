<template>
  <div class="space-y-5">
    <!-- Welcome -->
    <section class="docs-panel relative overflow-hidden px-6 py-10 sm:px-10 sm:py-12">
      <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_18rem_at_90%_0%,rgb(var(--accent-rgb)/0.14),transparent_70%)]" aria-hidden="true"></div>
      <div class="@container relative">
      <div class="grid items-center gap-8 @[50rem]:grid-cols-[minmax(0,1fr)_auto]">
        <div class="docs-in">
          <p class="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">menu_book</span>Personal Developer Documentation
          </p>
          <h1 class="mt-4 text-4xl font-bold tracking-tight text-on-surface sm:text-5xl">Panha Docs</h1>
          <p class="mt-4 max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
            Practical guides for the tools I build with every day: from setting up a machine to shipping
            Flutter apps, Nuxt sites and Laravel APIs on PostgreSQL and Supabase.
          </p>
          <button
            type="button"
            class="mt-7 flex w-full max-w-lg items-center gap-3 rounded-2xl border border-line bg-background px-4 py-3.5 text-left text-on-surface-variant shadow-sm transition-colors hover:border-primary/40"
            aria-haspopup="dialog"
            @click="searchOpen = true"
          >
            <span class="material-symbols-outlined text-[22px]" aria-hidden="true">search</span>
            <span class="flex-1">Search {{ pageCount || '' }} pages…</span>
            <kbd class="rounded-md border border-primary/15 bg-primary/10 px-1.5 py-0.5 font-sans text-xs font-semibold text-primary">{{ shortcut }}</kbd>
          </button>
          <dl v-if="index" class="mt-7 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <div><dt class="text-on-surface-variant">Topics</dt><dd class="text-2xl font-bold text-on-surface">{{ topics.length }}</dd></div>
            <div><dt class="text-on-surface-variant">Pages</dt><dd class="text-2xl font-bold text-on-surface">{{ pageCount }}</dd></div>
            <div><dt class="text-on-surface-variant">Sections</dt><dd class="text-2xl font-bold text-on-surface">{{ index.sections.length }}</dd></div>
          </dl>
        </div>
        <DocsHeroArt icon="menu_book" class="hidden @[50rem]:block" />
      </div>
      </div>
    </section>

    <!-- Loading / error -->
    <div v-if="!index && !failed" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      <div v-for="n in 6" :key="n" class="docs-panel h-36 animate-pulse"></div>
    </div>
    <div v-else-if="failed" class="docs-panel px-6 py-12 text-center">
      <p class="text-on-surface-variant">The docs couldn't be loaded.</p>
      <button type="button" class="btn-secondary mt-4" @click="loadIndex(true)">Try again</button>
    </div>

    <!-- Sections -->
    <section v-for="(section, si) in index?.sections ?? []" :key="section.name" class="docs-panel docs-in px-6 py-7 sm:px-8" :style="{ '--d': `${si * 60}ms` }" :aria-labelledby="`section-${si}`">
      <h2 :id="`section-${si}`" class="flex items-center gap-3 text-xl font-bold text-on-surface">
        <span class="h-6 w-1 rounded-full bg-primary" aria-hidden="true"></span>{{ section.name }}
      </h2>
      <ul class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <li v-for="topic in section.topics" :key="topic.slug">
          <NuxtLink
            :to="`/${topic.slug}/${topic.pages[0]!.slug}`"
            class="group flex h-full flex-col rounded-2xl border border-line bg-background p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10"
          >
            <span class="flex items-start justify-between">
              <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface ring-1 ring-line">
                <DocsIcon :name="topic.icon" size-class="text-[28px] text-primary" />
              </span>
              <span class="material-symbols-outlined text-[20px] text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true">arrow_forward</span>
            </span>
            <span class="mt-4 text-lg font-semibold text-on-surface">{{ topic.title }}</span>
            <span class="mt-1 flex-1 text-sm leading-relaxed text-on-surface-variant">{{ topic.description }}</span>
            <span class="mt-4 text-xs font-medium text-on-surface-variant">{{ topic.pages.length }} {{ topic.pages.length === 1 ? 'page' : 'pages' }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { DOCS_SEO } from '#shared/docs'
import { useDocs } from '~/composables/useDocs'

definePageMeta({ layout: 'docs' })

const { index, failed, loadIndex, topics, pageCount, searchOpen } = useDocs()
useHead({ title: DOCS_SEO.title, meta: [{ name: 'description', content: DOCS_SEO.description }] })

const shortcut = ref('Ctrl K')
onMounted(() => {
  loadIndex()
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) shortcut.value = '⌘ K'
})
</script>
