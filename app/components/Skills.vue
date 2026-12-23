<template>
  <section id="skills" class="section">
    <div ref="sectionRef" class="container-page">
      <SectionHeading
        :eyebrow="t('skills.eyebrow')"
        :title="c.skills.title"
        :lead="c.skills.lead"
      />

      <!-- Live "me -> skills" map. -->
      <SkillMap class="mt-12" />

      <!-- Practices -->
      <article class="card reveal mt-12 p-6" :class="{ 'reveal-hidden': !isVisible }" style="transition-delay: 150ms">
        <div class="flex items-center gap-3">
          <span class="material-symbols-outlined text-[22px] text-primary">verified</span>
          <h3 class="text-base font-semibold text-on-surface">{{ t('skills.howIWork') }}</h3>
        </div>
        <ul class="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-x-8">
          <li v-for="(practice, pi) in c.skills.practices" :key="practice" class="skill-row flex gap-3 text-sm leading-relaxed text-on-surface-variant" :class="{ 'is-in': isVisible }" :style="{ transitionDelay: `${350 + pi * 80}ms` }">
            <span class="material-symbols-outlined mt-0.5 text-[16px] text-emerald-600 dark:text-emerald-400">check</span>
            <span>{{ practice }}</span>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useScrollAnimate } from '~/composables/useScrollAnimate'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

const { sectionRef, isVisible } = useScrollAnimate(0.05)

const { content: c } = useSiteContent()
const { t } = useI18n()
</script>

<style scoped>
/* Practices slide in one after another once the section is visible. */
.skill-row {
  opacity: 0;
  transform: translateX(-10px);
  transition: opacity 0.5s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.skill-row.is-in {
  opacity: 1;
  transform: none;
}
</style>
