<template>
  <!-- Always dark (`dark` scopes the dark colors to the hero): white particles on black. -->
  <section id="hero" class="hero dark relative isolate overflow-hidden bg-black pt-32 pb-20 text-on-surface md:pt-40 md:pb-28">
    <!--
      Backdrop: an organic particle field in WebGL; three.js loads after the page is up. It stops
      while the hero is off screen, shows one still frame with reduced motion, and falls back to a
      static glow without WebGL. The scrim keeps the intro readable on top of it.
    -->
    <BackgroundsOrganicParticleBackground
      particle-style="morph"
      :focus="particleFocus"
      :scale="1.3"
      class="hero-particles -z-10"
    />
    <div aria-hidden="true" class="hero-scrim pointer-events-none absolute inset-0 -z-10"></div>

    <div class="container-page grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
      <!-- Intro: each line eases in on first paint with a short stagger (pure CSS, no JS wait). -->
      <div class="lg:col-span-7">
        <p class="hero-in inline-flex items-center gap-2 rounded-full border border-line bg-background px-3 py-1 text-sm text-on-surface-variant" style="--d: 0ms">
          <span class="relative flex h-2 w-2">
            <span class="ping-soft absolute inline-flex h-full w-full rounded-full bg-emerald-500"></span>
            <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
          </span>
          {{ c.profile.availability }}
        </p>

        <h1 class="hero-in mt-6 text-5xl font-bold tracking-tight text-on-surface sm:text-6xl" style="--d: 60ms">
          {{ c.profile.name }}
        </h1>
        <p class="hero-in mt-3 text-xl font-medium text-on-surface-variant sm:text-2xl" style="--d: 120ms">
          {{ c.profile.role }}
        </p>

        <p class="hero-in mt-6 max-w-xl text-base leading-relaxed text-on-surface-variant md:text-lg" style="--d: 180ms">
          {{ c.hero.intro }}
        </p>

        <div class="hero-in mt-8 flex flex-wrap items-center gap-3" style="--d: 240ms">
          <a href="#portfolio" class="btn-primary group" @click="(e) => scrollTo('#portfolio', e)">
            {{ t('hero.viewWork') }}
            <span class="material-symbols-outlined text-[18px] transition-transform duration-200 group-hover:translate-x-0.5">arrow_forward</span>
          </a>
          <a href="#contact" class="btn-secondary" @click="(e) => scrollTo('#contact', e)">
            {{ t('hero.getInTouch') }}
          </a>
          <a v-if="c.profile.github_url" :href="c.profile.github_url" target="_blank" rel="noopener noreferrer"
             class="btn-secondary !px-3" :aria-label="t('hero.github')">
            <Icon name="mdi:github" class="text-xl" />
          </a>
          <a v-if="c.profile.linkedin_url" :href="c.profile.linkedin_url" target="_blank" rel="noopener noreferrer"
             class="btn-secondary !px-3" :aria-label="t('hero.linkedin')">
            <Icon name="mdi:linkedin" class="text-xl" />
          </a>
        </div>

        <dl class="hero-in mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6" style="--d: 300ms">
          <div v-for="fact in c.hero.facts" :key="fact.label">
            <dt class="text-xs font-medium uppercase tracking-wider text-on-surface-variant">{{ fact.label }}</dt>
            <dd class="mt-1 text-sm font-semibold text-on-surface">{{ fact.value }}</dd>
          </div>
        </dl>
      </div>

      <!-- Portrait -->
      <div class="hero-in lg:col-span-5" style="--d: 150ms">
        <div class="float-soft relative mx-auto max-w-sm lg:ml-auto lg:mr-0">
          <div aria-hidden="true" class="glow-pulse pointer-events-none absolute -inset-8 -z-10 rounded-full bg-primary/20 blur-3xl"></div>
          <div aria-hidden="true" class="absolute -inset-3 rounded-[28px] border border-line"></div>
          <!--
            Fixed aspect box + placeholder color: no layout jump. The photo eases in once decoded and
            in view, softly blurred, and turns sharp under a spotlight that follows the cursor.
          -->
          <PortfolioProfileImageReveal
            :src="c.profile.portrait_url"
            :alt="t('hero.portrait', { name: c.profile.name })"
            :width="840"
            :height="840"
            priority="high"
            class="aspect-square rounded-3xl border border-line bg-zinc-900 shadow-xl shadow-black/10"
          />
          <div class="absolute -bottom-5 left-5 right-5 flex items-center justify-between gap-3 rounded-xl border border-line bg-background px-4 py-3 shadow-lg">
            <div class="flex items-center gap-2 text-sm">
              <span class="material-symbols-outlined text-[18px] text-on-surface-variant">location_on</span>
              <span class="font-medium text-on-surface">{{ c.profile.location }}</span>
            </div>
            <span class="font-mono text-xs text-on-surface-variant">{{ c.profile.timezone }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

const { content: c } = useSiteContent()
const { t } = useI18n()

// The particle formation surrounds the portrait on wide screens (it centers on tall ones).
const particleFocus: [number, number] = [0.42, 0]

const scrollTo = (href: string, e: Event) => {
  e.preventDefault()
  const target = document.querySelector(href)
  if (!target) return
  window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 72, behavior: 'smooth' })
}
</script>

<style scoped>
.hero {
  /* Keep the hero's painting isolated from the rest of the page. */
  contain: paint;
}

/* The particle field fades out toward the bottom edge, into the next section. */
.hero-particles {
  -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent);
  mask-image: linear-gradient(to bottom, #000 72%, transparent);
}

/* Darkens the field behind the text: evenly on small screens, from the left on wide ones. */
.hero-scrim {
  background: rgb(0 0 0 / 0.55);
}
@media (min-width: 1024px) {
  .hero-scrim {
    background: linear-gradient(90deg, rgb(0 0 0 / 0.7) 0%, rgb(0 0 0 / 0.35) 40%, transparent 62%);
  }
}

/* .hero-in lives in main.css (the skills site uses it too).
   The portrait's own entrance lives in portfolio/ProfileImageReveal.vue. */
</style>
