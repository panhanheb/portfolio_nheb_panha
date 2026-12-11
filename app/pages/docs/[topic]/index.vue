<template>
  <div class="docs-panel px-6 py-16 text-center">
    <template v-if="missing">
      <span class="material-symbols-outlined text-[44px] text-primary/70" aria-hidden="true">search_off</span>
      <h1 class="mt-4 text-2xl font-bold tracking-tight text-on-surface">Topic not found</h1>
      <p class="mt-2 text-on-surface-variant">There is no “{{ route.params.topic }}” in the docs.</p>
      <NuxtLink to="/" class="btn-primary mt-7">Docs home</NuxtLink>
    </template>
    <div v-else class="mx-auto h-4 w-48 animate-pulse rounded bg-surface" aria-busy="true"></div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { DOCS_SEO } from '#shared/docs'
import { useDocs } from '~/composables/useDocs'

definePageMeta({ layout: 'docs' })

/** "/flutter" opens the topic's first page ("/flutter/introduction"). */
const route = useRoute()
const { loadIndex, findTopic } = useDocs()
const missing = ref(false)
useHead({ title: () => (missing.value ? `Topic not found · ${DOCS_SEO.suffix}` : DOCS_SEO.suffix) })

loadIndex().then(() => {
  const topic = findTopic(String(route.params.topic ?? ''))
  if (topic?.pages[0]) navigateTo({ path: `/${topic.slug}/${topic.pages[0].slug}`, hash: route.hash }, { replace: true })
  else missing.value = true
})
</script>
