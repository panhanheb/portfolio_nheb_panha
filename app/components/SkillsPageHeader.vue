<template>
  <!-- Header of a skills-site page: "// label", a large title, the intro, then the page's own controls. -->
  <section class="relative border-b border-line">
    <DocsRuler class="left-0 hidden md:block" />
    <DocsRuler side="right" class="right-0 hidden md:block" />

    <div class="container-page pb-10 pt-10 sm:pb-12 sm:pt-14">
      <p class="hero-in docs-label" style="--d: 0ms">// {{ eyebrow.toLowerCase() }}</p>
      <h1 class="hero-in mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]" style="--d: 60ms">
        <slot name="title">{{ title }}</slot>
      </h1>
      <p v-if="lead" class="hero-in mt-4 max-w-2xl leading-relaxed text-on-surface-variant md:text-lg" style="--d: 120ms">{{ lead }}</p>
      <div v-if="$slots.default" class="hero-in mt-7 max-w-2xl" style="--d: 180ms">
        <slot />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{ eyebrow: string; title?: string; lead?: string }>()
</script>
