<template>
  <!-- Back to top: an always-dark 48px column with the scroll position, after 400px of scroll. -->
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="opacity-0 translate-y-3"
    leave-active-class="transition duration-200 ease-in"
    leave-to-class="opacity-0 translate-y-3"
  >
    <button
      v-if="shown"
      type="button"
      class="dark bracketed group !fixed bottom-5 right-5 z-40 flex w-12 flex-col items-center border border-line bg-card/90 pb-2 pt-3 text-on-surface shadow-lg shadow-black/20 backdrop-blur-xl sm:bottom-6 sm:right-6"
      :aria-label="`Back to top (${percent}% down the page)`"
      @click="toTop"
    >
      <!-- Fills with the accent as the page scrolls -->
      <span class="absolute inset-y-0 left-0 w-0.5 bg-line" aria-hidden="true">
        <span class="absolute inset-x-0 top-0 bg-primary" :style="{ height: `${percent}%` }"></span>
      </span>
      <span class="font-mono text-base leading-none transition-transform duration-200 group-hover:-translate-y-0.5" aria-hidden="true">↑</span>
      <span class="my-2 h-px w-6 bg-line" aria-hidden="true"></span>
      <span class="font-mono text-[11px] font-medium leading-tight tabular-nums" aria-hidden="true">{{ String(percent).padStart(3, '0') }}</span>
      <span class="font-mono text-[9px] uppercase leading-tight tracking-[0.12em] text-on-surface-variant" aria-hidden="true">top</span>
    </button>
  </Transition>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const shown = ref(false)
const percent = ref(0)
let frame = 0

const update = () => {
  frame = 0
  const max = document.documentElement.scrollHeight - window.innerHeight
  shown.value = window.scrollY > 400
  percent.value = max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 0
}
const onScroll = () => {
  if (!frame) frame = requestAnimationFrame(update)
}
const toTop = () => {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
  document.getElementById('main')?.focus({ preventScroll: true })
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  update()
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
})
</script>
