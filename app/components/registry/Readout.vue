<template>
  <!-- A bracketed strip of readouts: [ skills 6 ][ agents 6 ][ license MIT ] -->
  <dl class="sk-readout bracketed">
    <div v-for="item in items" :key="item.label">
      <dt class="docs-label">{{ item.label }}</dt>
      <dd class="font-mono text-[13px] font-medium text-on-surface">
        <span v-if="item.live" class="sk-status mr-1.5 align-[1px]" aria-hidden="true"></span>{{ item.value }}
      </dd>
    </div>
  </dl>
</template>

<script lang="ts">
export interface ReadoutItem {
  label: string
  value: string | number
  /** A green status square before the value (something live). */
  live?: boolean
}
</script>

<script setup lang="ts">
defineProps<{ items: ReadoutItem[] }>()
</script>
