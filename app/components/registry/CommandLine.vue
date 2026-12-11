<template>
  <div class="code-surface group relative flex items-start gap-2 py-2.5 pl-3.5 pr-11">
    <span v-if="prompt" class="select-none pt-px font-mono text-[12.5px] text-primary" aria-hidden="true">$</span>
    <code class="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12.5px] leading-relaxed text-zinc-200">{{ command }}</code>
    <button
      type="button"
      class="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:text-white"
      :aria-label="copied ? 'Copied' : `Copy: ${command}`"
      @click="copy(command, 'cmd')"
    >
      <span class="material-symbols-outlined text-[17px]" aria-hidden="true">{{ copied ? 'check' : 'content_copy' }}</span>
    </button>
    <span class="sr-only" aria-live="polite">{{ copied ? 'Copied to the clipboard' : '' }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useClipboard } from '~/composables/useClipboard'

/** A shell command in a terminal-style box, with a Copy button. */
withDefaults(defineProps<{ command: string; prompt?: boolean }>(), { prompt: true })
const clip = useClipboard()
const copy = clip.copy
const copied = computed(() => clip.copied.value === 'cmd')
</script>
