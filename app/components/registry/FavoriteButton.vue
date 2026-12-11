<template>
  <button
    type="button"
    class="relative z-10 inline-flex items-center gap-1.5 rounded-lg border transition-colors"
    :class="[
      compact ? 'h-8 w-8 justify-center' : 'h-9 px-3 text-sm font-medium',
      on ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'border-line bg-background text-on-surface-variant hover:border-rose-500/30 hover:text-rose-600 dark:hover:text-rose-400',
    ]"
    :aria-pressed="on"
    :aria-label="on ? `Remove ${label} from favorites` : `Add ${label} to favorites`"
    :title="on ? 'In your favorites' : 'Add to favorites'"
    @click.prevent.stop="onClick"
  >
    <span class="material-symbols-outlined text-[18px]" :class="{ 'heart-pop': popped }" :style="{ fontVariationSettings: `'FILL' ${on ? 1 : 0}` }" aria-hidden="true">favorite</span>
    <span v-if="!compact">{{ on ? 'Saved' : 'Save' }}</span>
    <span v-if="!compact && shownCount !== null" class="tabular-nums text-on-surface-variant">{{ formatCount(shownCount) }}</span>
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
