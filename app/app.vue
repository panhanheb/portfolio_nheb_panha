<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'
import { SEO } from '#shared/locale'

// The server already wrote these into the HTML for crawlers (server/plugins/localeHead.ts);
// keep them in the domain's language while the app runs (e.g. after leaving /admin).
const { locale } = useI18n()
useHead({
  htmlAttrs: { lang: locale },
  title: () => SEO[locale.value].title
})
</script>
