<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'
import { SEO, isSkillsHost } from '#shared/locale'

// The server already wrote these into the HTML for crawlers (server/plugins/localeHead.ts);
// keep them in the domain's language while the app runs (e.g. after leaving /admin).
// The skills site (skill.example.com) sets its own titles per page.
const { locale } = useI18n()
const onSkillsSite = import.meta.client && isSkillsHost(window.location.host)
useHead({
  htmlAttrs: { lang: locale },
  title: onSkillsSite ? undefined : () => SEO[locale.value].title
})
</script>
