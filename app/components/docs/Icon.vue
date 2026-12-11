<template>
  <Icon v-if="iconify" :name="name" :class="sizeClass" aria-hidden="true" />
  <span v-else class="material-symbols-outlined leading-none" :class="sizeClass" aria-hidden="true">{{ name || 'description' }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { isIconifyIcon } from '#shared/docs'

/** A topic's icon: an Iconify name ("logos:flutter") or a Material Symbols name ("home"). */
const props = withDefaults(defineProps<{ name: string; sizeClass?: string }>(), { sizeClass: 'text-[20px]' })
const iconify = computed(() => isIconifyIcon(props.name))
</script>
