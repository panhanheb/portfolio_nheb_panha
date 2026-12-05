import { useI18n } from '~/composables/useI18n'

// Pick the language from the domain (km.example.com = Khmer) before the page renders.
export default defineNuxtPlugin(() => {
  useI18n().initLocale()
})
