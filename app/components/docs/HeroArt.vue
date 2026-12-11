<template>
  <!-- A laptop and a phone on a pedestal, showing the topic's icon: drawn with CSS, decorative only. -->
  <div class="hero-art relative h-[13.5rem] w-[23rem] select-none" aria-hidden="true">
    <div class="absolute bottom-2 left-1/2 h-16 w-[19rem] -translate-x-1/2 rounded-[50%] bg-gradient-to-b from-white to-primary/15 shadow-[0_18px_40px_-12px_rgb(var(--accent-rgb)/0.45)] ring-1 ring-primary/10 dark:from-zinc-800 dark:to-primary/20"></div>
    <div class="absolute bottom-6 left-1/2 h-10 w-[17rem] -translate-x-1/2 rounded-[50%] bg-gradient-to-b from-primary/5 to-primary/20 blur-[1px]"></div>

    <!-- Plant -->
    <div class="absolute bottom-[3.4rem] left-[1.6rem]">
      <span class="leaf -rotate-[28deg]" style="--h: 3.6rem; left: -0.6rem"></span>
      <span class="leaf rotate-[6deg]" style="--h: 4.4rem; left: 0.5rem"></span>
      <span class="leaf rotate-[34deg]" style="--h: 3.4rem; left: 1.5rem"></span>
      <span class="absolute -bottom-0.5 left-[-0.4rem] h-6 w-9 rounded-b-xl rounded-t-md bg-gradient-to-b from-white to-violet-100 shadow ring-1 ring-primary/10 dark:from-zinc-700 dark:to-zinc-800"></span>
    </div>

    <!-- Laptop -->
    <div class="absolute bottom-[3.6rem] left-[4.6rem] w-[13.5rem]">
      <div class="rounded-t-xl border-[6px] border-b-[8px] border-zinc-800 bg-gradient-to-br from-violet-500 via-primary to-indigo-500 shadow-xl dark:border-zinc-700">
        <div class="relative flex h-[7.4rem] items-center justify-center overflow-hidden">
          <span class="absolute -bottom-6 -left-4 h-20 w-36 rounded-[50%] bg-white/15"></span>
          <span class="absolute -right-6 -top-8 h-20 w-24 rounded-full bg-white/10"></span>
          <DocsIcon :name="icon" size-class="relative text-[3.6rem] drop-shadow-lg" />
        </div>
      </div>
      <div class="mx-[-0.9rem] h-2.5 rounded-b-xl bg-gradient-to-b from-zinc-300 to-zinc-400 dark:from-zinc-600 dark:to-zinc-700"></div>
    </div>

    <!-- Phone -->
    <div class="absolute bottom-[3.2rem] right-[1.4rem] w-[4.6rem] rounded-[1.1rem] border-[5px] border-zinc-800 bg-gradient-to-b from-violet-500 to-indigo-500 shadow-xl dark:border-zinc-700">
      <div class="flex h-[8.2rem] items-center justify-center">
        <DocsIcon :name="icon" size-class="text-[2rem] drop-shadow" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ icon: string }>()
</script>

<style scoped>
.leaf {
  position: absolute;
  bottom: 1rem;
  width: 1.15rem;
  height: var(--h);
  border-radius: 50% 50% 50% 50% / 70% 70% 30% 30%;
  transform-origin: bottom center;
  background: linear-gradient(to top, rgb(var(--accent-rgb) / 0.55), rgb(var(--accent-rgb) / 0.2));
}
</style>
