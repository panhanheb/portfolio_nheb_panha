<template>
  <!-- A square hairline pager: [← prev][1][…][4][5][6][…][12][next →], the current page inverted. -->
  <nav v-if="pages > 1" class="inline-flex max-w-full border border-line bg-card" :aria-label="label">
    <button
      type="button"
      class="page-cell gap-1.5 px-2.5 sm:px-3"
      :disabled="page <= 1"
      aria-label="Previous page"
      @click="go(page - 1)"
    >
      <span aria-hidden="true">←</span><span class="hidden sm:inline" aria-hidden="true">prev</span>
    </button>
    <template v-for="(p, i) in items" :key="`${p}-${i}`">
      <span v-if="p === 0" class="page-cell text-on-surface-variant/60" aria-hidden="true">…</span>
      <button
        v-else
        type="button"
        class="page-cell min-w-9 px-2 tabular-nums"
        :class="p === page ? 'is-current' : ''"
        :aria-current="p === page ? 'page' : undefined"
        :aria-label="`Page ${p}`"
        @click="go(p)"
      >
        {{ String(p).padStart(2, '0') }}
      </button>
    </template>
    <button
      type="button"
      class="page-cell gap-1.5 px-2.5 sm:px-3"
      :disabled="page >= pages"
      aria-label="Next page"
      @click="go(page + 1)"
    >
      <span class="hidden sm:inline" aria-hidden="true">next</span><span aria-hidden="true">→</span>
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
/* Cells share hairlines: each one after the first draws its left edge. */
.page-cell {
  @apply flex h-8 min-w-8 shrink-0 items-center justify-center font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-on-surface-variant transition-colors
    hover:bg-fill hover:text-on-surface disabled:pointer-events-none disabled:opacity-35;
}
.page-cell + .page-cell {
  @apply border-l border-line;
}
.page-cell.is-current {
  @apply bg-on-surface text-background hover:bg-on-surface hover:text-background;
}
span.page-cell {
  @apply hover:bg-transparent;
}
</style>
