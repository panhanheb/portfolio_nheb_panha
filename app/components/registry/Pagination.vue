<template>
  <nav v-if="pages > 1" class="flex flex-wrap items-center justify-center gap-1.5" :aria-label="label">
    <button
      type="button"
      class="page-btn"
      :disabled="page <= 1"
      aria-label="Previous page"
      @click="go(page - 1)"
    >
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_left</span>
    </button>
    <template v-for="(p, i) in items" :key="`${p}-${i}`">
      <span v-if="p === 0" class="px-1.5 text-sm text-on-surface-variant" aria-hidden="true">…</span>
      <button
        v-else
        type="button"
        class="page-btn min-w-9 px-2 text-sm font-medium"
        :class="p === page ? '!border-primary !bg-primary text-white dark:text-zinc-950' : ''"
        :aria-current="p === page ? 'page' : undefined"
        :aria-label="`Page ${p}`"
        @click="go(p)"
      >
        {{ p }}
      </button>
    </template>
    <button
      type="button"
      class="page-btn"
      :disabled="page >= pages"
      aria-label="Next page"
      @click="go(page + 1)"
    >
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
    </button>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/** Page numbers with ellipses (0 = gap): 1 … 4 5 6 … 12. */
const props = withDefaults(defineProps<{ page: number; total: number; pageSize: number; label?: string }>(), { label: 'Pagination' })
const emit = defineEmits<{ 'update:page': [page: number] }>()

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

const items = computed(() => {
  const n = pages.value
  const p = props.page
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1)
  const set = new Set([1, n, p - 1, p, p + 1].filter(x => x >= 1 && x <= n))
  const sorted = [...set].sort((a, b) => a - b)
  const out: number[] = []
  sorted.forEach((x, i) => {
    if (i && x - sorted[i - 1]! > 1) out.push(0)
    out.push(x)
  })
  return out
})

const go = (p: number) => {
  const next = Math.min(Math.max(1, p), pages.value)
  if (next !== props.page) emit('update:page', next)
}
</script>

<style scoped>
.page-btn {
  @apply flex h-9 min-w-9 items-center justify-center rounded-lg border border-line bg-background text-on-surface-variant transition-colors
    hover:border-primary/40 hover:text-on-surface disabled:pointer-events-none disabled:opacity-40;
}
</style>
