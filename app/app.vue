<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>



<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'
import { SEO, isDocsHost, isSkillsHost } from '#shared/locale'




// The server already wrote these into the HTML for crawlers (server/plugins/localeHead.ts);
// keep them in the domain's language while the app runs (e.g. after leaving /admin).
// The skills site (skill.example.com) and the docs site (doc.example.com) set their own titles per page.
const { locale } = useI18n()
const ownTitles = import.meta.client && (isSkillsHost(window.location.host) || isDocsHost(window.location.host))
useHead({
  htmlAttrs: { lang: locale },
  title: ownTitles ? undefined : () => SEO[locale.value].title
})
</script>
