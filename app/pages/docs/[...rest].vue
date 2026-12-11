<template>
  <div class="bracketed mx-auto flex max-w-5xl flex-col items-center border border-line px-6 py-20 text-center">
    <p class="docs-label">// error 404</p>
    <h1 class="mt-3 text-3xl font-semibold tracking-tight text-on-surface">Page not found</h1>
    <p class="mt-3 max-w-md text-on-surface-variant">This address isn't part of the docs. Search for what you need, or start from the overview.</p>
    <div class="mt-7 flex flex-wrap justify-center gap-3">
      <button type="button" class="btn-secondary !rounded-none font-mono" @click="searchOpen = true">
        <span class="text-primary" aria-hidden="true">$</span> find docs
      </button>
      <NuxtLink to="/" class="btn-primary !rounded-none">Docs overview</NuxtLink>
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
