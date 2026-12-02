<template>
  <a href="#about"
     class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-white focus:text-xs focus:font-bold">
    {{ t('nav.skip') }}
  </a>
  <ScrollProgress />
  <Header />
  <div id="main">
    <slot />
  </div>
  <Footer />
  <FloatingChat />
</template>

<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'

const { t } = useI18n()
</script>
