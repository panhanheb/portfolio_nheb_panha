<template>
  <main>
    <section class="relative isolate overflow-hidden pb-16 pt-28 md:pb-20 md:pt-36">
      <!-- Same backdrop as the home page's first section: the static CSS grid, plus the interactive grid layer. -->
      <div aria-hidden="true" class="hero-backdrop pointer-events-none absolute inset-0 -z-10"></div>
      <HeroGrid />
      <div class="container-page grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
        <div class="lg:col-span-7">
          <p class="text-sm font-semibold uppercase tracking-[0.18em] text-primary">{{ t('about.eyebrow') }}</p>
          <h1 class="mt-4 text-4xl font-bold tracking-tight text-on-surface sm:text-5xl">{{ t('footer.aboutMe') }}</h1>
          <p class="mt-4 text-xl font-medium text-on-surface-variant">{{ c.profile.role }} <span aria-hidden="true">·</span> {{ c.profile.location }}</p>
          <p class="mt-6 max-w-2xl text-base leading-relaxed text-on-surface-variant md:text-lg">{{ c.hero.intro }}</p>

          <div class="mt-8 flex flex-wrap gap-3">
            <a v-if="c.profile.github_url" :href="c.profile.github_url" target="_blank" rel="noopener noreferrer" class="btn-secondary">
              <Icon name="mdi:github" class="text-xl" />
              GitHub
              <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_outward</span>
            </a>
            <a v-if="c.profile.linkedin_url" :href="c.profile.linkedin_url" target="_blank" rel="noopener noreferrer" class="btn-secondary">
              <Icon name="mdi:linkedin" class="text-xl" />
              LinkedIn
              <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_outward</span>
            </a>
            <a href="/#contact" class="btn-primary">{{ t('nav.contactMe') }}</a>
          </div>

          <p class="mt-7 text-sm text-on-surface-variant">
            {{ c.profile.location }} <span aria-hidden="true">·</span> {{ c.profile.timezone }}
          </p>
        </div>

        <div class="mx-auto w-full max-w-sm lg:col-span-5">
          <div class="relative aspect-[4/5] overflow-hidden rounded-3xl border border-line bg-surface p-2 shadow-xl shadow-black/10">
            <img
              :src="c.profile.portrait_url"
              :alt="t('hero.portrait', { name: c.profile.name })"
              class="h-full w-full rounded-[1.25rem] object-cover"
              width="480"
              height="600"
              fetchpriority="high"
            />
            <div class="absolute inset-x-5 bottom-5 rounded-2xl border border-white/15 bg-zinc-950/80 px-5 py-4 text-white backdrop-blur-md">
              <p class="font-semibold">{{ c.profile.name }}</p>
              <p class="mt-1 text-sm text-white/75">{{ c.profile.availability }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <About />
    <WorkTimeline />
    <Education />
  </main>
</template>

<script setup lang="ts">
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

const { content: c, load } = useSiteContent()
const { t } = useI18n()
load()

useSeoMeta({
  title: () => `${t('footer.aboutMe')} | ${c.value.profile.name}`,
  description: () => c.value.hero.intro
})
</script>
