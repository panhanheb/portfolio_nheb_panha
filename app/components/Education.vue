<template>
  <section v-if="items.length" id="education" class="section border-t border-line">
    <div ref="sectionRef" class="container-page">
      <SectionHeading :eyebrow="t('education.eyebrow')" :title="c.education.title" :lead="c.education.lead || undefined" />

      <div class="mt-12 grid gap-5" :class="items.length > 1 ? 'md:grid-cols-2' : 'max-w-3xl'">
        <article
          v-for="(item, index) in items"
          :key="index"
          class="card reveal relative flex gap-5 overflow-hidden p-6 sm:p-7"
          :class="{ 'reveal-hidden': !isVisible }"
          :style="{ transitionDelay: `${Math.min(index, 5) * 90}ms` }"
        >
          <!-- Soft accent wash in the corner -->
          <div aria-hidden="true" class="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/10 blur-2xl"></div>

          <span
            v-if="item.logo && !brokenLogos.has(item.logo)"
            class="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-line bg-background p-1.5 shadow-sm"
          >
            <img
              :src="item.logo"
              :alt="`${item.school} logo`"
              width="64"
              height="64"
              loading="lazy"
              class="h-full w-full object-contain"
              @error="markBroken(item.logo)"
            />
          </span>
          <span v-else class="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <span class="material-symbols-outlined text-[26px]">school</span>
          </span>

          <div class="relative min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span v-if="item.period" class="chip !py-0.5 font-mono">{{ item.period }}</span>
            </div>
            <h3 class="text-lg font-semibold leading-snug text-on-surface" :class="{ 'mt-2': item.period }">{{ item.degree }}</h3>
            <p class="mt-1.5 text-[15px] text-on-surface-variant">{{ item.school }}</p>
            <p v-if="item.location" class="mt-2 inline-flex items-center gap-1 text-sm text-on-surface-variant">
              <span class="material-symbols-outlined text-[16px]">location_on</span>{{ item.location }}
            </p>  
            <p v-if="item.description" class="mt-3 whitespace-pre-line text-sm leading-relaxed text-on-surface-variant">{{ item.description }}</p>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useScrollAnimate } from '~/composables/useScrollAnimate'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

const { sectionRef, isVisible } = useScrollAnimate(0.1)
const { content: c } = useSiteContent()
const { t } = useI18n()

const RUPP_LOGO = '/image/education/rupp.png'
const ITE_LOGO = '/image/education/ite.png'

// Entries without their own logo get one automatically: ITE degrees use the ITE mark,
// other RUPP degrees use the university seal.
const autoLogo = (i: { degree?: string; school?: string }) => {
  if (/\bITE\b|Information Technology Engineering/i.test(i.degree || '')) return ITE_LOGO
  if (/RUPP|Royal University of Phnom Penh/i.test(i.school || '')) return RUPP_LOGO
  return ''
}

// Hide empty rows; the whole section disappears if there are none.
const items = computed(() =>
  c.value.education.items
    .filter(i => i.degree?.trim() || i.school?.trim())
    .map(i => ({ ...i, logo: i.logo || autoLogo(i) }))
)

// If a logo file can't load, show the graduation-cap icon instead of a broken image.
const brokenLogos = ref(new Set<string>())
const markBroken = (src: string) => { brokenLogos.value = new Set(brokenLogos.value).add(src) }
</script>
