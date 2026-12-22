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

      <div class="docs-label my-4 flex items-center gap-3" aria-hidden="true">
        <span class="h-px flex-1 border-t border-dashed border-line"></span>or<span class="h-px flex-1 border-t border-dashed border-line"></span>
      </div>

      <form v-if="step === 'email'" class="grid gap-2" @submit.prevent="send">
        <div class="field">
          <label for="signin-email" class="docs-label shrink-0">Email</label>
          <input id="signin-email" v-model.trim="email" type="email" required autocomplete="email" placeholder="you@example.com" class="field-input" />
        </div>
        <button type="submit" class="btn-secondary rounded-none" :disabled="busy || !email">Email me a sign-in code</button>
      </form>
      <form v-else class="grid gap-2" @submit.prevent="verify">
        <p class="text-sm text-on-surface-variant">We sent a code to <strong class="font-mono text-[13px] font-medium text-on-surface">{{ email }}</strong>.</p>
        <div class="field">
          <label for="signin-code" class="docs-label shrink-0"><span aria-hidden="true">Code</span><span class="sr-only">Code from the email</span></label>
          <input
            id="signin-code"
            v-model.trim="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="10"
            required
            placeholder="000000"
            class="field-input tracking-[0.3em]"
          />
        </div>
        <button type="submit" class="btn-primary rounded-none" :disabled="busy || code.length < 6">Sign in</button>
        <button type="button" class="docs-label justify-self-start py-1 transition-colors hover:text-on-surface" @click="step = 'email'; code = ''">← Use another email</button>
      </form>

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

<style scoped>
/* A square field with its label inside, like the home page's search: "EMAIL  you@example.com" */
.field {
  @apply flex h-10 items-center gap-3 border border-line bg-background px-3 transition-colors focus-within:border-primary;
}
.field-input {
  @apply h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[13px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-0;
}
</style>
