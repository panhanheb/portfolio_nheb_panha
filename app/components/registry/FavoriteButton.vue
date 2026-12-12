<template>
  <!-- Square and hairline: a heart cell (compact), or [ ♥ save | 12 ]. -->
  <button
    type="button"
    class="group/fav relative z-10 inline-flex h-8 shrink-0 border transition-colors"
    :class="[
      compact ? 'w-8 items-center justify-center' : 'items-stretch font-mono text-[11px] font-medium uppercase tracking-[0.1em]',
      on ? 'border-on-surface/30 bg-fill text-on-surface' : 'border-line text-on-surface-variant hover:border-on-surface/30 hover:bg-fill hover:text-on-surface',
    ]"
    :aria-pressed="on"
    :aria-label="on ? `Remove ${label} from favorites` : `Add ${label} to favorites`"
    :title="on ? 'In your favorites' : 'Add to favorites'"
    @click.prevent.stop="onClick"
  >
    <span :class="compact ? 'contents' : 'flex items-center gap-1.5 pl-2 pr-2.5'">
      <span
        class="material-symbols-outlined text-[17px] transition-colors"
        :class="[{ 'heart-pop': popped }, on ? 'text-rose-600 dark:text-rose-400' : 'group-hover/fav:text-rose-600 dark:group-hover/fav:text-rose-400']"
        :style="{ fontVariationSettings: `'FILL' ${on ? 1 : 0}` }"
        aria-hidden="true"
      >favorite</span>
      <span v-if="!compact">{{ on ? 'Saved' : 'Save' }}</span>
    </span>
    <span v-if="!compact && shownCount !== null" class="flex items-center border-l border-line px-2.5 tabular-nums text-on-surface-variant">{{ formatCount(shownCount) }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useSkillFavorites } from '~/composables/useSkillFavorites'

/**
 * Heart toggle for a skill. Works without an account (this browser); saved to the account
 * when signed in. `count` is the public favorites count, adjusted by your own click.
 */
const props = withDefaults(defineProps<{ slug: string; label?: string; count?: number | null; compact?: boolean }>(), {
  label: 'this skill',
  count: null,
  compact: false,
})

const { isFavorite, toggle, init } = useSkillFavorites()
onMounted(() => { init() })

const on = computed(() => isFavorite(props.slug))
const initial = ref<boolean | null>(null)
const popped = ref(false)

// The server's count includes the user's favorite once it's saved to the account; adjust by
// the difference from the state the page loaded with.
const shownCount = computed(() => {
  if (props.count === null) return null
  if (initial.value === null) return props.count
  return Math.max(0, props.count + (on.value === initial.value ? 0 : on.value ? 1 : -1))
})

const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n))

const onClick = async () => {
  if (initial.value === null) initial.value = on.value
  const added = await toggle(props.slug)
  if (added) {
    popped.value = false
    requestAnimationFrame(() => { popped.value = true })
  }
}
</script>

<style scoped>
.heart-pop {
  animation: heartPop 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes heartPop {
  40% { transform: scale(1.3); }
}
@media (prefers-reduced-motion: reduce) {
  .heart-pop { animation: none; }
}
</style>
