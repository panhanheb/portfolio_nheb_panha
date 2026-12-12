<template>
  <!-- One skill in a hairline grid (.sk-grid). The whole cell links to the skill. -->
  <article class="sk-cell bracketed bracketed-hover group relative flex flex-col p-5 transition-colors hover:bg-fill/40">
    <div class="flex min-h-8 items-center justify-between gap-3">
      <span class="docs-label flex items-center gap-2">
        <span>{{ String(index).padStart(3, '0') }}</span>
        <template v-if="skill.featured">
          <span aria-hidden="true">·</span>
          <span class="text-on-surface">featured</span>
        </template>
      </span>
      <!-- e.g. a favorite button; above the cell's link overlay -->
      <span v-if="$slots.action" class="relative z-10 -mr-1.5"><slot name="action" /></span>
    </div>

    <h3 class="mt-2 text-[17px] font-semibold leading-snug tracking-tight text-on-surface">
      <NuxtLink :to="href" class="after:absolute after:inset-0">{{ skill.title }}</NuxtLink>
    </h3>
    <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-on-surface-variant">{{ skill.description }}</p>

    <ul v-if="skill.tags.length" class="mt-4 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-on-surface-variant" aria-label="Tags">
      <li v-for="tag in skill.tags.slice(0, 4)" :key="tag">#{{ tag }}</li>
    </ul>

    <!-- mt-auto pins the meta line to the bottom when cells share a row height. -->
    <div class="mt-auto pt-5">
      <div class="sk-dash flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 font-mono text-[11px] text-on-surface-variant">
        <span>v{{ skill.version }}</span>
        <span>{{ skill.minutes }} min</span>
        <span>{{ skill.sections }} sec<span class="sr-only">tions</span></span>
        <span v-if="skill.installs !== null && skill.installs !== undefined" :title="`${skill.installs.toLocaleString('en')} installs`">
          ↓ {{ compact(skill.installs) }}<span class="sr-only"> installs</span>
        </span>
        <span v-if="skill.installable" class="border border-line px-1 leading-4" title="Installable with npx panha-skills">cli</span>
        <span class="sk-cell-go ml-auto text-on-surface" aria-hidden="true">open →</span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { SkillSummary } from '#shared/skills'

/** A skill in the skills site's hairline grids (home, search, favorites). */
defineProps<{ skill: SkillSummary; href: string; index: number }>()

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n))
</script>
