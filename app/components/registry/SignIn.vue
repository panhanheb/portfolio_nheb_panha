<template>
  <div>
    <p v-if="!available" class="text-sm text-on-surface-variant">
      Accounts aren't available on this site. Your favorites and installed skills are kept in this browser.
    </p>
    <template v-else>
      <button type="button" class="btn-primary w-full rounded-none" :disabled="busy" @click="github">
        <svg viewBox="0 0 16 16" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
        Continue with GitHub
      </button>

      <p v-if="error" class="mt-3 border border-red-500/30 bg-red-500/5 px-3 py-2 font-mono text-[12px] leading-relaxed text-red-700 dark:text-red-300" role="alert">
        <span aria-hidden="true">× </span>{{ error }}
      </p>
      <p class="sk-dash mt-4 pt-3 text-xs leading-relaxed text-on-surface-variant">
        An account keeps your favorites and installed skills in sync across devices. Nothing else is stored.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { authErrorText } from '~/composables/useAuth'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

/** Sign in to the skills site with GitHub (it leaves the page and comes back signed in). */
defineEmits<{ done: [] }>()
const { available, signInWithGitHub } = useSkillsAuth()
const route = useRoute()

const busy = ref(false)
const error = ref('')

// Back from GitHub with ?auth_error=<reason> when it didn't work.
onMounted(() => {
  const reason = route.query.auth_error
  if (typeof reason === 'string') error.value = authErrorText(reason) || 'Sign-in didn\'t work. Try again.'
})

const github = async () => {
  busy.value = true
  error.value = ''
  await signInWithGitHub()
}
</script>
