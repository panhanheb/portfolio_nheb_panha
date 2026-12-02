<template>
  <section id="timeline" class="section">
    <div ref="sectionRef" class="container-page">
      <SectionHeading
        :eyebrow="t('experience.eyebrow')"
        :title="t('experience.title')"
        :lead="t('experience.lead')"
      />

      <ol class="relative mt-14 md:ml-[11rem]">
        <!-- The timeline line draws itself downward when the section comes into view. -->
        <span aria-hidden="true" class="timeline-line" :class="{ 'is-drawn': isVisible }"></span>
        <li
          v-for="(item, index) in experiences"
          :key="item.id || index"
          class="reveal relative pb-12 pl-8 last:pb-0 md:pl-10"
          :class="{ 'reveal-hidden': !isVisible }"
          :style="{ transitionDelay: `${Math.min(index, 6) * 90}ms` }"
        >
          <!-- Marker -->
          <span
            aria-hidden="true"
            class="timeline-marker absolute -left-[7px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-background"
            :class="[index === 0 ? 'bg-primary' : 'bg-line', { 'is-in': isVisible }]"
            :style="{ transitionDelay: `${300 + Math.min(index, 6) * 180}ms` }"
          >
            <span v-if="index === 0" class="ping-soft absolute inset-0 rounded-full bg-primary"></span>
          </span>

          <!-- Period (sits left of the line on desktop) -->
          <p class="mb-2 font-mono text-xs text-on-surface-variant md:absolute md:-left-[11rem] md:top-1 md:mb-0 md:w-36 md:text-right">
            {{ item.period }}
          </p>

          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 class="text-lg font-semibold text-on-surface">{{ item.role }}</h3>
            <span class="chip !py-0.5">{{ item.type }}</span>
          </div>
          <p class="mt-1 text-sm text-on-surface-variant">
            <span class="font-medium text-on-surface">{{ item.company }}</span>
            <span class="mx-1.5">·</span>{{ item.location }}
          </p>

          <p class="mt-4 max-w-3xl text-[15px] leading-relaxed text-on-surface-variant">{{ item.summary }}</p>

          <ul class="mt-4 max-w-3xl space-y-2">
            <li v-for="(highlight, hIdx) in item.highlights" :key="hIdx" class="flex gap-3 text-sm leading-relaxed text-on-surface-variant">
              <span aria-hidden="true" class="mt-2 h-1 w-1 shrink-0 rounded-full bg-on-surface-variant"></span>
              <span>{{ highlight }}</span>
            </li>
          </ul>

          <div class="mt-5 flex flex-wrap gap-1.5">
            <span v-for="t in item.tech_stack" :key="t" class="chip">{{ t }}</span>
          </div>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useScrollAnimate } from '~/composables/useScrollAnimate'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

const { sectionRef, isVisible } = useScrollAnimate(0.05)

const { experiences } = useSiteContent()
const { t } = useI18n()
</script>

<style scoped>
/* Vertical line that draws from top to bottom. */
.timeline-line {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 1px;
  background: linear-gradient(to bottom, rgb(var(--accent-rgb)), rgb(var(--border-rgb)) 30%);
  transform: scaleY(0);
  transform-origin: top;
  transition: transform 1.4s cubic-bezier(0.65, 0, 0.35, 1) 0.15s;
}
.timeline-line.is-drawn {
  transform: scaleY(1);
}

/* Markers pop in as the line reaches them. */
.timeline-marker {
  transform: scale(0);
  transition: transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.timeline-marker.is-in {
  transform: scale(1);
}
</style>
