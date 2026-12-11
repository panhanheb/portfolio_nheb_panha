<template>
  <!-- A measuring ruler down an edge (styles: assets/css/docs-ui.css). Decoration only. -->
  <div ref="el" class="docs-ruler pointer-events-none absolute inset-y-0" :class="side === 'right' ? 'is-right' : ''" aria-hidden="true">
    <span v-for="n in marks" :key="n" class="docs-ruler-label" :style="{ top: `${n * 96}px` }">{{ String(n * 96).padStart(4, '0') }}</span>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

withDefaults(defineProps<{ side?: 'left' | 'right' }>(), { side: 'left' })

const el = ref<HTMLElement | null>(null)
const marks = ref(0)
let observer: ResizeObserver | null = null

onMounted(() => {
  if (!el.value) return
  observer = new ResizeObserver(([entry]) => {
    const next = Math.max(0, Math.floor(((entry?.contentRect.height ?? 0) - 8) / 96))
    if (next !== marks.value) marks.value = next
  })
  observer.observe(el.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>
