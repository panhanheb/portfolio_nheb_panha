<template>
  <section id="skills" class="section">
    <div ref="sectionRef" class="container-page">
      <SectionHeading
        :eyebrow="t('skills.eyebrow')"
        :title="c.skills.title"
        :lead="c.skills.lead"
      />

      <!-- Live "me -> skills" map; the cards below list the same skills in detail. -->
      <SkillMap class="mt-12" />

      <div class="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <article
          v-for="(group, i) in c.skills.groups"
          :key="group.title"
          class="card reveal p-6"
          :class="{ 'reveal-hidden': !isVisible }"
          :style="{ transitionDelay: `${Math.min(i, 6) * 70}ms` }"
        >
          <div class="flex items-center gap-3">
            <span class="material-symbols-outlined text-[22px] text-primary">{{ group.icon }}</span>
            <h3 class="text-base font-semibold text-on-surface">{{ group.title }}</h3>
          </div>
          <ul class="mt-5 space-y-3">
            <li v-for="(skill, si) in group.items" :key="skill.name" class="skill-row flex items-center gap-3 text-sm" :class="{ 'is-in': isVisible }" :style="{ transitionDelay: `${Math.min(i, 6) * 70 + 200 + si * 60}ms` }">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface">
                <Icon :name="skill.icon" class="text-base" />
              </span>
              <span class="font-medium text-on-surface">{{ skill.name }}</span>
              <span v-if="skill.note" class="ml-auto text-xs text-on-surface-variant">{{ skill.note }}</span>
            </li>
          </ul>
        </article>

        <!-- Practices -->
        <article class="card reveal p-6 sm:col-span-2 lg:col-span-1" :class="{ 'reveal-hidden': !isVisible }" style="transition-delay: 350ms">
          <div class="flex items-center gap-3">
            <span class="material-symbols-outlined text-[22px] text-primary">verified</span>
            <h3 class="text-base font-semibold text-on-surface">{{ t('skills.howIWork') }}</h3>
          </div>
          <ul class="mt-5 space-y-3">
            <li v-for="(practice, pi) in c.skills.practices" :key="practice" class="skill-row flex gap-3 text-sm leading-relaxed text-on-surface-variant" :class="{ 'is-in': isVisible }" :style="{ transitionDelay: `${550 + pi * 80}ms` }">
              <span class="material-symbols-outlined mt-0.5 text-[16px] text-emerald-600 dark:text-emerald-400">check</span>
              <span>{{ practice }}</span>
            </li>
          </ul>
        </article>
      </div>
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
/* Skills slide in one after another once the section is visible. */
.skill-row {
  opacity: 0;
  transform: translateX(-10px);
  transition: opacity 0.5s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.skill-row.is-in {
  opacity: 1;
  transform: none;
}
/* Icons get a small bounce on hover. */
.skill-row:hover :deep(svg),
.skill-row:hover .iconify {
  transform: scale(1.15) rotate(-4deg);
}
.skill-row :deep(svg) {
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
</style>
