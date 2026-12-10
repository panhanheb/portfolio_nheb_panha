<template>
  <!-- Header of a skills-site page: the hero backdrop and interactive grid, lines easing in. -->
  <section class="relative isolate overflow-hidden">
    <div aria-hidden="true" class="hero-backdrop pointer-events-none absolute inset-0 -z-10"></div>
    <HeroGrid />

    <div class="container-page pb-12 pt-14 text-center sm:pb-14 sm:pt-20">
      <span class="hero-in eyebrow" style="--d: 0ms">{{ eyebrow }}</span>
      <h1 class="hero-in mx-auto mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]" style="--d: 60ms">
        <slot name="title">{{ title }}</slot>
      </h1>
      <p v-if="lead" class="hero-in mx-auto mt-4 max-w-2xl leading-relaxed text-on-surface-variant md:text-lg" style="--d: 120ms">{{ lead }}</p>
      <div v-if="$slots.default" class="hero-in mx-auto mt-8 max-w-xl" style="--d: 180ms">
        <slot />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{ eyebrow: string; title?: string; lead?: string }>()
</script>
