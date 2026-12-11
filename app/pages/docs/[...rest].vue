<template>
  <div class="docs-panel flex flex-col items-center px-6 py-20 text-center">
    <span class="material-symbols-outlined text-[44px] text-primary/70" aria-hidden="true">search_off</span>
    <h1 class="mt-4 text-2xl font-bold tracking-tight text-on-surface">Page not found</h1>
    <p class="mt-2 max-w-md text-on-surface-variant">This address isn't part of the docs. Search for what you need, or start from the home page.</p>
    <div class="mt-7 flex flex-wrap justify-center gap-3">
      <button type="button" class="btn-secondary" @click="searchOpen = true">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">search</span>Search
      </button>
      <NuxtLink to="/" class="btn-primary">Docs home</NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { DOCS_SEO } from '#shared/docs'
import { useDocs } from '~/composables/useDocs'

definePageMeta({ layout: 'docs' })
const { searchOpen } = useDocs()
useHead({ title: `Page not found · ${DOCS_SEO.suffix}`, meta: [{ name: 'robots', content: 'noindex' }] })
</script>
