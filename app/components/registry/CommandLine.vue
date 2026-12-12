<template>
  <!-- A dark square command line: "$ command", and a copy cell down the right edge. -->
  <div class="code-surface relative flex items-start py-2.5 pl-3.5 pr-[4.75rem]">
    <span v-if="prompt" class="select-none pr-2 font-mono text-[12.5px] leading-relaxed text-zinc-500" aria-hidden="true">$</span>
    <code class="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12.5px] leading-relaxed text-zinc-200">{{ command }}</code>
    <button
      type="button"
      class="absolute inset-y-0 right-0 w-16 border-l border-white/10 font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-colors hover:bg-white/5 hover:text-white focus-visible:text-white"
      :class="copied ? 'text-white' : 'text-zinc-400'"
      :aria-label="copied ? 'Copied' : `Copy: ${command}`"
      @click="copy(command, 'cmd')"
    >
      {{ copied ? 'OK' : 'copy' }}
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
