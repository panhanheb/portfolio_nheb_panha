<template>
  <!-- A skills-site section heading: "// label", a plain title, one line of intro, then readouts. -->
  <header v-reveal :class="center ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'">
    <p class="docs-label">// {{ label }}</p>
    <component :is="level" class="mt-3 text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl">
      <slot name="title">{{ title }}</slot>
    </component>
    <p v-if="lead" class="mt-3 max-w-2xl leading-relaxed text-on-surface-variant" :class="center ? 'mx-auto' : ''">{{ lead }}</p>
    <RegistryReadout v-if="readouts?.length" :items="readouts" class="mt-5" />
    <slot />
  </header>
</template>

<script setup lang="ts">
import type { ReadoutItem } from './Readout.vue'

withDefaults(
  defineProps<{ label: string; title?: string; lead?: string; readouts?: ReadoutItem[]; center?: boolean; level?: 'h1' | 'h2' }>(),
  { level: 'h2' }
)
</script>
