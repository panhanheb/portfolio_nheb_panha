<template>
  <div>
    <p v-if="!available" class="text-sm text-on-surface-variant">
      Accounts aren't available on this site. Your favorites and installed skills are kept in this browser.
    </p>
    <template v-else>
      <button type="button" class="btn-primary w-full" :disabled="busy" @click="github">
        <svg viewBox="0 0 16 16" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
        Continue with GitHub
      </button>

      <div class="my-4 flex items-center gap-3 text-xs text-on-surface-variant" aria-hidden="true">
        <span class="h-px flex-1 bg-line"></span>or<span class="h-px flex-1 bg-line"></span>
      </div>

      <form v-if="step === 'email'" class="grid gap-2" @submit.prevent="send">
        <label for="signin-email" class="sr-only">Email</label>
        <input id="signin-email" v-model.trim="email" type="email" required autocomplete="email" placeholder="you@example.com" class="input" />
        <button type="submit" class="btn-secondary" :disabled="busy || !email">Email me a sign-in code</button>
      </form>
      <form v-else class="grid gap-2" @submit.prevent="verify">
        <p class="text-sm text-on-surface-variant">We sent a code to <strong class="text-on-surface">{{ email }}</strong>.</p>
        <label for="signin-code" class="sr-only">Code from the email</label>
        <input
          id="signin-code"
          v-model.trim="code"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="10"
          required
          placeholder="Code from the email"
          class="input font-mono tracking-[0.3em]"
        />
        <button type="submit" class="btn-primary" :disabled="busy || code.length < 6">Sign in</button>
        <button type="button" class="text-xs text-on-surface-variant hover:text-primary" @click="step = 'email'; code = ''">Use another email</button>
      </form>

      <p v-if="error" class="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
      <p class="mt-4 text-xs leading-relaxed text-on-surface-variant">
        An account keeps your favorites and installed skills in sync across devices. Nothing else is stored.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

/** Sign in to the skills site: GitHub, or a one-time code by email. */
const emit = defineEmits<{ done: [] }>()
const { available, signInWithGitHub, sendCode, verifyCode } = useSkillsAuth()

const step = ref<'email' | 'code'>('email')
const email = ref('')
const code = ref('')
const busy = ref(false)
const error = ref('')

const run = async (fn: () => Promise<void>) => {
  busy.value = true
  error.value = ''
  try {
    await fn()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Something went wrong. Try again.'
  } finally {
    busy.value = false
  }
}

const github = () => run(signInWithGitHub)
const send = () => run(async () => {
  await sendCode(email.value)
  step.value = 'code'
})
const verify = () => run(async () => {
  await verifyCode(email.value, code.value)
  emit('done')
})
</script>
