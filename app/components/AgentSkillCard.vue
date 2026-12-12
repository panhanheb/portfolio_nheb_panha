<template>
  <article class="card card-hover group relative flex flex-col p-6">
    <img
      v-if="skill.coverImage"
      :src="skill.coverImage"
      alt=""
      loading="lazy"
      decoding="async"
      class="-mx-6 -mt-6 mb-5 aspect-[16/9] w-[calc(100%+3rem)] max-w-none rounded-t-2xl border-b border-line object-cover"
    />
    <div class="flex items-start justify-between gap-3">
      <h3 class="min-w-0 text-lg font-semibold leading-snug text-on-surface">
        <NuxtLink :to="href" class="after:absolute after:inset-0 after:rounded-2xl">{{ skill.title }}</NuxtLink>
        <span v-if="skill.featured" class="sr-only">({{ featuredLabel }})</span>
      </h3>
      <span v-if="skill.featured || $slots.action" class="-mr-1.5 -mt-1 flex shrink-0 items-center gap-1">
        <!-- relative z-10: above the card's link overlay, so the tooltip shows. -->
        <span
          v-if="skill.featured"
          class="material-symbols-outlined relative z-10 flex h-8 w-8 items-center justify-center text-[18px] text-primary"
          style="font-variation-settings: 'FILL' 1"
          aria-hidden="true"
          :title="featuredLabel"
        >star</span>
        <!-- e.g. a favorite button; sits above the card's link overlay -->
        <slot name="action" />
      </span>
    </div>
    <p class="mt-2.5 line-clamp-3 text-sm leading-relaxed text-on-surface-variant">{{ skill.description }}</p>

    <ul v-if="skill.tags.length" class="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
      <li v-for="tag in skill.tags.slice(0, 4)" :key="tag" class="chip !px-2 !py-0.5 !text-[11px]">{{ tag }}</li>
    </ul>

    <!-- mt-auto pins the footer to the bottom when cards share a row height; pt-5 keeps a gap above it. -->
    <div class="mt-auto pt-5">
      <div class="flex items-center gap-4 border-t border-line pt-4 text-xs text-on-surface-variant">
        <span class="inline-flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">schedule</span>
          {{ minutesLabel }}
        </span>
        <span v-if="showStats && skill.installs !== null" class="inline-flex items-center gap-1" :title="`${skill.installs.toLocaleString('en')} installs`">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
          {{ compact(skill.installs) }}
          <span class="sr-only">installs</span>
        </span>
        <span v-else class="inline-flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">format_list_bulleted</span>
          {{ sectionsLabel }}
        </span>
        <span v-if="showStats && skill.installable" class="rounded border border-line px-1.5 py-px font-mono text-[10px] uppercase tracking-wide" title="Installable with npx panha-skills">cli</span>
        <span class="ml-auto font-mono text-[11px]">v{{ skill.version }}</span>
        <span class="material-symbols-outlined text-[18px] text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true">arrow_forward</span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SkillSummary } from '#shared/skills'

/** One skill as a card; the whole card links to its page. Labels default to English. */
const props = withDefaults(
  defineProps<{
    skill: SkillSummary
    href: string
    featuredLabel?: string
    minRead?: string
    sectionsText?: string
    /** Installs and the CLI badge (skills site); the portfolio section leaves them out. */
    showStats?: boolean
  }>(),
  { featuredLabel: 'Featured', minRead: '{n} min read', sectionsText: '{n} sections', showStats: false }
)

const minutesLabel = computed(() => props.minRead.replace('{n}', String(props.skill.minutes)))
const sectionsLabel = computed(() => props.sectionsText.replace('{n}', String(props.skill.sections)))
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n))
</script>
