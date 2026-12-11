<template>
  <!-- Always dark: a stack switch over the command that starts a project, with a copy cell -->
  <div v-if="stacks.length" class="dark bracketed border border-zinc-800 bg-[#0e0e11] text-zinc-100">
    <div class="flex items-stretch border-b border-zinc-800">
      <span class="flex items-center px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400">// quickstart</span>
      <div class="ml-auto flex" role="tablist" aria-label="Stack">
        <button
          v-for="s in stacks"
          :key="s.topic"
          type="button"
          role="tab"
          class="border-l border-zinc-800 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors"
          :class="s.topic === active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'"
          :aria-selected="s.topic === active"
          @click="active = s.topic"
        >{{ s.name }}</button>
      </div>
    </div>
    <div class="flex items-stretch">
      <code class="min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-4 py-4 font-mono text-[13.5px]"><span class="select-none text-indigo-400">$ </span>{{ current.command }}</code>
      <button
        type="button"
        class="shrink-0 border-l border-zinc-800 px-4 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors hover:bg-white/[0.06] hover:text-white"
        :class="copied ? 'text-emerald-400' : 'text-zinc-400'"
        :aria-label="copied ? 'Copied' : 'Copy command'"
        @click="copy"
      >{{ copied ? 'copied' : 'copy' }}</button>
    </div>
    <NuxtLink :to="`/${current.topic}/installation`" class="flex items-center justify-between border-t border-zinc-800 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-400 transition-colors hover:text-white">
      <span>{{ current.name }} installation guide</span><span aria-hidden="true">→</span>
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocs } from '~/composables/useDocs'
import { writeClipboard } from '~/composables/useClipboard'

/** The same commands as each topic's installation page. */
const STACKS = [
  { topic: 'flutter', name: 'Flutter', command: 'flutter create my_app' },
  { topic: 'laravel', name: 'Laravel', command: 'laravel new my-app' },
  { topic: 'nuxt', name: 'Nuxt', command: 'npm create nuxt@latest my-app' },
]

const { findTopic } = useDocs()
// Only stacks whose installation page is on the site.
const stacks = computed(() => STACKS.filter(s => findTopic(s.topic)?.pages.some(p => p.slug === 'installation')))
const active = ref(STACKS[0]!.topic)
const current = computed(() => stacks.value.find(s => s.topic === active.value) ?? stacks.value[0] ?? STACKS[0]!)

const copied = ref(false)
const copy = async () => {
  if (!(await writeClipboard(current.value.command))) return
  copied.value = true
  setTimeout(() => { copied.value = false }, 1600)
}
</script>
