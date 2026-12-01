<template>
  <div aria-hidden="true" class="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
    <div ref="bar" class="scroll-bar h-full origin-left"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'

// Thin bar at the top that fills as the visitor scrolls down the page.
const bar = ref<HTMLElement | null>(null)
let frame = 0

const update = () => {
  frame = 0
  const max = document.documentElement.scrollHeight - window.innerHeight
  const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0
  if (bar.value) bar.value.style.transform = `scaleX(${progress})`
}
const onScroll = () => {
  if (!frame) frame = requestAnimationFrame(update)
}

onMounted(() => {
  update()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
})
</script>

<style scoped>
.scroll-bar {
  transform: scaleX(0);
  background: linear-gradient(90deg, rgb(var(--accent-rgb) / 0.6), rgb(var(--accent-rgb)));
  box-shadow: 0 0 10px rgb(var(--accent-rgb) / 0.6);
  will-change: transform;
}
</style>
