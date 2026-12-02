import { useI18n } from '~/composables/useI18n'

// Apply the visitor's saved language (or browser language) before the page renders.
export default defineNuxtPlugin(() => {
  useI18n().initLocale()
})
