<template>
  <section id="contact" class="section">
    <div ref="contactRef" class="container-page grid gap-12 lg:grid-cols-12">
      <!-- Info -->
      <div class="reveal lg:col-span-5" :class="{ 'reveal-hidden': !contactVisible }">
        <SectionHeading
          :eyebrow="t('contact.eyebrow')"
          :title="c.contact.title"
          :lead="c.contact.lead"
        />

        <ul class="mt-10 space-y-3">
          <li class="card flex items-center justify-between gap-4 p-4">
            <div class="flex min-w-0 items-center gap-3">
              <span class="material-symbols-outlined text-[20px] text-on-surface-variant">mail</span>
              <a :href="`mailto:${email}`" class="truncate text-sm font-medium text-on-surface hover:text-primary">{{ email }}</a>
            </div>
            <button class="btn-secondary !px-3 !py-1.5 text-xs" :aria-label="copied ? t('contact.copiedLabel') : t('contact.copyLabel')" @click="copyEmail">
              <span class="material-symbols-outlined text-[16px]">{{ copied ? 'check' : 'content_copy' }}</span>
              {{ copied ? t('contact.copied') : t('contact.copy') }}
            </button>
          </li>
          <li class="card flex items-center gap-3 p-4">
            <span class="material-symbols-outlined text-[20px] text-on-surface-variant">location_on</span>
            <span class="text-sm font-medium text-on-surface">{{ c.profile.location }} <span class="font-normal text-on-surface-variant">({{ c.profile.timezone }})</span></span>
          </li>
        </ul>
      </div>

      <!-- Form -->
      <div class="reveal lg:col-span-7" :class="{ 'reveal-hidden': !contactVisible }" style="transition-delay: 120ms">
        <!-- Libraries.dev Beam around the whole form card: full strength and a slower lap than
             the buttons', since the card is much larger. -->
        <BorderBeam size="md" color-variant="colorful" :duration="6">
          <form class="card space-y-5 p-6 sm:p-8" novalidate @submit.prevent="handleSubmit">
            <div class="grid gap-5 sm:grid-cols-2">
              <div>
                <label for="c-name" class="label">{{ t('contact.name') }}</label>
                <input id="c-name" v-model="form.name" required autocomplete="name" maxlength="120" class="input" />
              </div>
              <div>
                <label for="c-email" class="label">{{ t('contact.email') }}</label>
                <input id="c-email" v-model="form.email" type="email" required autocomplete="email" maxlength="200" class="input" />
              </div>
            </div>

            <div>
              <label for="c-type" class="label">{{ t('contact.topic') }}</label>
              <select id="c-type" v-model="form.type" class="input">
                <option value="Mobile App Development">{{ t('contact.topicMobile') }}</option>
                <option value="Full-Stack Web Development">{{ t('contact.topicWeb') }}</option>
                <option value="Backend / API">{{ t('contact.topicBackend') }}</option>
                <option value="Full-time Role">{{ t('contact.topicFulltime') }}</option>
                <option value="General Inquiry">{{ t('contact.topicOther') }}</option>
              </select>
            </div>

            <div>
              <label for="c-message" class="label">{{ t('contact.message') }}</label>
              <textarea id="c-message" v-model="form.message" required rows="5" maxlength="5000"
                        :placeholder="t('contact.messagePlaceholder')"
                        class="input resize-y"></textarea>
            </div>

            <p v-if="statusMessage" role="status"
               class="flex items-start gap-2 rounded-lg border px-4 py-3 text-sm"
               :class="isSuccess
                 ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                 : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'">
              <span class="material-symbols-outlined text-[18px]">{{ isSuccess ? 'check_circle' : 'error' }}</span>
              {{ statusMessage }}
            </p>

            <!-- Libraries.dev Beam, as on the hero's "Get in touch". It fades out while the
                 message is sending, when the spinner takes over. -->
            <BorderBeam class="flex w-full sm:w-fit" size="md" color-variant="colorful" :strength="0.7"
                        :active="!isSubmitting">
              <button type="submit" :disabled="isSubmitting" class="btn-secondary w-full sm:w-auto">
                <span v-if="isSubmitting" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
                {{ isSubmitting ? t('contact.sending') : t('contact.send') }}
              </button>
            </BorderBeam>
          </form>
        </BorderBeam>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'
import { useScrollAnimate } from '~/composables/useScrollAnimate'

const { sectionRef: contactRef, isVisible: contactVisible } = useScrollAnimate(0.1)

const { content: c } = useSiteContent()
const { t } = useI18n()
const email = computed(() => c.value.profile.email)

const form = reactive({
  name: '',
  email: '',
  type: 'Mobile App Development',
  message: ''
})

const isSubmitting = ref(false)
const statusMessage = ref('')
const isSuccess = ref(true)
const copied = ref(false)

const copyEmail = async () => {
  try {
    await navigator.clipboard.writeText(email.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    window.location.href = `mailto:${email.value}`
  }
}

const handleSubmit = async () => {
  if (isSubmitting.value) return
  if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
    isSuccess.value = false
    statusMessage.value = t('contact.required')
    return
  }

  isSubmitting.value = true
  statusMessage.value = ''
  try {
    await $fetch('/api/contact', { method: 'POST', body: form })
    isSuccess.value = true
    statusMessage.value = t('contact.success')
    form.name = ''
    form.email = ''
    form.message = ''
  } catch (error: any) {
    isSuccess.value = false
    statusMessage.value = error?.data?.statusMessage || error?.statusMessage
      || `${t('contact.error')} (${email.value})`
  } finally {
    isSubmitting.value = false
  }
}
</script>
