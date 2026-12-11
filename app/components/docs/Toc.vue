<template>
  <div class="bracketed border border-line bg-background">
    <div class="flex items-center justify-between border-b border-line px-3 py-2">
      <span class="docs-label">// on this page</span>
      <span class="docs-label tabular-nums text-on-surface">{{ Math.round(progress) }}%</span>
    </div>
    <!-- Read progress -->
    <div class="h-0.5 bg-line" role="progressbar" aria-label="Read progress" :aria-valuenow="Math.round(progress)" aria-valuemin="0" aria-valuemax="100">
      <div class="h-full origin-left bg-primary" :style="{ transform: `scaleX(${progress / 100})` }"></div>
    </div>

    <ul class="max-h-[calc(100vh-22rem)] overflow-y-auto py-2 text-[13px]">
      <li v-for="h in items" :key="h.id">
        <a
          :href="`#${h.id}`"
          class="relative flex items-baseline gap-2.5 py-1 pr-3 transition-colors"
          :class="[
            h.level === 3 ? 'pl-[2.6rem]' : 'pl-3',
            activeId === h.id
              ? 'bg-surface font-medium text-on-surface before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary'
              : 'text-on-surface-variant hover:text-on-surface',
          ]"
          :aria-current="activeId === h.id ? 'location' : undefined"
          @click.prevent="$emit('go', h.id)"
        >
          <span v-if="h.number" class="w-5 shrink-0 font-mono text-[10.5px] tabular-nums" :class="activeId === h.id ? 'text-primary' : 'text-on-surface-variant/60'">{{ h.number }}</span>
          <span class="min-w-0">{{ h.text }}</span>
        </a>
      </li>
    </ul>

    <div class="border-t border-line px-3 py-2">
      <a href="#main" class="docs-label transition-colors hover:text-on-surface" @click.prevent="toTop">back to top ↑</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SkillHeading } from '#shared/skills'
import { pad } from '~/composables/useDocs'

const props = defineProps<{ toc: SkillHeading[]; activeId: string; progress: number }>()
defineEmits<{ go: [id: string] }>()

/** h2s numbered 01, 02... like the headings on the page (assets/css/doc-prose.css). */
const items = computed(() => {
  let n = 0
  return props.toc.map(h => ({ ...h, number: h.level === 2 ? pad(++n) : '' }))
})

const toTop = () => {
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  history.replaceState(history.state, '', window.location.pathname + window.location.search)
}
</script>
