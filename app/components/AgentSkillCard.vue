<template>
  <article class="card card-hover group relative flex flex-col p-6">
    <div class="flex items-center justify-between gap-3">
      <span class="text-xs font-semibold uppercase tracking-wider text-primary">{{ skill.category }}</span>
      <span v-if="skill.featured" class="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant">
        <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">star</span>
        {{ featuredLabel }}
      </span>
    </div>

    <h3 class="mt-3 text-lg font-semibold leading-snug text-on-surface">
      <NuxtLink :to="href" class="after:absolute after:inset-0 after:rounded-2xl">{{ skill.title }}</NuxtLink>
    </h3>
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
        <span class="inline-flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">format_list_bulleted</span>
          {{ sectionsLabel }}
        </span>
        <span class="material-symbols-outlined ml-auto text-[18px] text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true">arrow_forward</span>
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
  }>(),
  { featuredLabel: 'Featured', minRead: '{n} min read', sectionsText: '{n} sections' }
)

const minutesLabel = computed(() => props.minRead.replace('{n}', String(props.skill.minutes)))
const sectionsLabel = computed(() => props.sectionsText.replace('{n}', String(props.skill.sections)))
</script>
