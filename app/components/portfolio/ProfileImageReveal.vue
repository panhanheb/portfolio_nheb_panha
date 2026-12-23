<template>
  <div
    ref="frame"
    class="profile-reveal relative isolate overflow-hidden"
    :class="{
      'is-interactive': mode === 'interactive',
      'is-entered': entered,
      'is-revealed': isRevealed,
      'is-settled': isSettled,
    }"
    @pointerdown="cancelAutoReveal"
  >
    <!--
      Cursor spotlight reveal. Layers, bottom to top:
        base  the photo, with the alt text: blurred while the effect runs, clear in the fallback
        wash  a light tint in the page's background color over the blurred part
        lens  a sharp copy of the photo, shown only inside the spotlight (CSS radial-gradient mask)
        ring  a faint accent halo along the spotlight's soft edge
      The frame's size, corners, border and placeholder color come from the parent's classes.
    -->
    <div class="profile-reveal__media relative h-full w-full" :style="{ '--reveal-blur': `${blur}px` }">
      <img
        ref="photo"
        :src="src"
        :alt="alt"
        :width="width"
        :height="height"
        :loading="loading"
        :fetchpriority="priority"
        decoding="async"
        draggable="false"
        class="profile-reveal__base block h-full w-full object-cover"
        @load="loaded = true"
      />
      <template v-if="mode === 'interactive'">
        <span aria-hidden="true" class="profile-reveal__wash absolute inset-0"></span>
        <!-- Same URL as the base photo, so the browser downloads and decodes it once. -->
        <span aria-hidden="true" class="profile-reveal__lens absolute inset-0">
          <img
            :src="src"
            alt=""
            :width="width"
            :height="height"
            :loading="loading"
            decoding="async"
            draggable="false"
            class="profile-reveal__sharp block h-full w-full object-cover"
          />
        </span>
        <span aria-hidden="true" class="profile-reveal__ring absolute inset-0"></span>
      </template>
    </div>

    <!-- For keyboards and touch screens: the same clear photo, one press away. -->
    <button
      v-if="mode === 'interactive' && entered"
      type="button"
      class="profile-reveal__toggle absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-background/85 text-on-surface shadow-sm transition-[opacity,color] duration-200 hover:text-primary"
      :aria-pressed="isRevealed"
      :aria-label="t('hero.revealPortrait')"
      :title="t('hero.revealPortrait')"
      @click="toggle()"
    >
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ isRevealed ? 'blur_on' : 'visibility' }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCursorSpotlight } from '~/composables/useCursorSpotlight'
import { useScrollReveal } from '~/composables/useScrollReveal'
import { useI18n } from '~/composables/useI18n'

/**
 * A softly blurred photo that turns sharp inside a spotlight that follows the cursor
 * (or the finger, while it is down). A tap or click clears the whole photo from that point,
 * and the corner button does the same for keyboards.
 *
 * Fallback: the plain, clear photo. That is what renders on the server and before mount, and
 * what stays with reduced motion or without CSS mask support. On touch screens the photo
 * clears by itself shortly after the entrance (autoRevealOnTouch), so nobody is left with a
 * blurred portrait for want of a cursor.
 */
const props = withDefaults(defineProps<{
  src: string
  /** Alt text. It goes on the base photo; the sharp copy is hidden from assistive technology. */
  alt: string
  width?: number
  height?: number
  loading?: 'eager' | 'lazy'
  /** fetchpriority: 'high' for an above-the-fold photo such as the hero's. */
  priority?: 'high' | 'low' | 'auto'
  /** Spotlight radius in px, kept within 100–150. Default: grows with the photo's width. */
  radius?: number
  /** Blur outside the spotlight, in px. */
  blur?: number
  /** On touch screens (no hover), clear the photo by itself after the entrance. Tap to blur it again. */
  autoRevealOnTouch?: boolean
}>(), {
  width: 840,
  height: 840,
  loading: 'eager',
  priority: 'auto',
  blur: 6,
  autoRevealOnTouch: true,
})

const { t } = useI18n()

const frame = ref<HTMLElement | null>(null)
const photo = ref<HTMLImageElement | null>(null)
const loaded = ref(false)

// Scroll-triggered entrance: once the photo has loaded and a quarter of it is on screen.
const { isVisible } = useScrollReveal(frame, { threshold: 0.25 })
const entered = computed(() => loaded.value && isVisible.value)

const { mode, isRevealed, isSettled, reveal, toggle } = useCursorSpotlight(frame, {
  radius: () => props.radius,
  enabled: entered,
})

// Touch screens: after the entrance, the spotlight blooms from the centre out to the clear photo,
// once most of it is on screen so the visitor sees it happen (on a phone the hero photo starts
// below the fold). Touching the photo first cancels it, so it never undoes what the visitor did.
const AUTO_REVEAL_DELAY_MS = 900
// Watched both ways, so a photo that is scrolled away (or pushed down as the page settles) during
// the delay starts the wait over.
const { isVisible: wellInView, stop: stopWatchingView } = useScrollReveal(frame, { threshold: 0.6, once: false })
let autoReveal: ReturnType<typeof setTimeout> | undefined
let autoRevealDone = false

/** The reveal has run, or the visitor touched the photo first: nothing automatic after that. */
const cancelAutoReveal = () => {
  clearTimeout(autoReveal)
  autoRevealDone = true
  stopWatchingView()
}

const touchScreen = () => window.matchMedia('(hover: none)').matches

watch(() => entered.value && wellInView.value, (on) => {
  clearTimeout(autoReveal)
  if (!on || autoRevealDone || !props.autoRevealOnTouch || mode.value !== 'interactive' || !touchScreen()) return
  autoReveal = setTimeout(() => {
    reveal()
    cancelAutoReveal()
  }, AUTO_REVEAL_DELAY_MS)
})

onMounted(() => {
  // A cached photo can finish loading before Vue attaches @load.
  if (photo.value?.complete && photo.value.naturalWidth > 0) loaded.value = true
  // With a mouse there is nothing to reveal automatically.
  if (!props.autoRevealOnTouch || !touchScreen()) cancelAutoReveal()
})

onBeforeUnmount(() => clearTimeout(autoReveal))
</script>

<style scoped>
.profile-reveal {
  /* Written by useCursorSpotlight while the effect runs; these are the resting values. */
  --spot-x: 50%;
  --spot-y: 50%;
  --spot-r: 0px;
  /* Accent halo strength, a little stronger on dark backgrounds. */
  --ring-alpha: 0.14;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.dark .profile-reveal {
  --ring-alpha: 0.22;
}
.profile-reveal.is-interactive {
  /* Vertical swipes still scroll the page (and pinch still zooms); horizontal drags move the spotlight. */
  touch-action: pan-y pinch-zoom;
}

/* ---- Entrance: hidden until the photo has loaded and scrolled into view ---- */
.profile-reveal__media {
  opacity: 0;
  transform: scale(1.04);
  transition:
    opacity 0.7s ease,
    transform 1.1s cubic-bezier(0.22, 1, 0.36, 1);
}
.is-entered .profile-reveal__media {
  opacity: 1;
  transform: none;
}

/* ---- Base photo ---- */
/* Enlarged a little while blurred, so the blur's soft rim falls outside the frame. The sharp
   copy gets the same scale, so the two line up exactly. */
.is-interactive .profile-reveal__base,
.profile-reveal__sharp {
  transform: scale(1.05);
}
.is-interactive .profile-reveal__base {
  /* Its own compositing layer: the blur is drawn once, not again on every spotlight frame. */
  will-change: transform;
  /* Enters heavily blurred... */
  filter: blur(calc(var(--reveal-blur) * 2.5)) saturate(0.85);
  transition: filter 0.9s cubic-bezier(0.22, 1, 0.36, 1);
}
/* ...settles to the soft resting blur... */
.is-interactive.is-entered .profile-reveal__base {
  filter: blur(var(--reveal-blur)) saturate(0.92);
}
/* ...and turns sharp while the spotlight grows past the corners to reveal the whole photo. */
.is-interactive.is-revealed .profile-reveal__base {
  filter: blur(0) saturate(1);
}

/* ---- Wash: sets the blurred part back so the clear spot stands out, in either theme ---- */
.profile-reveal__wash {
  background: rgb(var(--bg-rgb) / 0.12);
  transition: opacity 0.6s ease;
}
.dark .profile-reveal__wash {
  background: rgb(var(--bg-rgb) / 0.24);
}
.is-revealed .profile-reveal__wash {
  opacity: 0;
}

/* ---- Lens: the sharp photo, inside the spotlight only ---- */
.profile-reveal__lens {
  /* Its own layer, so redrawing the mask leaves the blurred photo underneath alone. */
  will-change: transform;
  /* Fully clear to 55% of the radius (SPOTLIGHT_SOLID in shared/spotlight.ts), then a soft fade. */
  -webkit-mask-image: radial-gradient(circle var(--spot-r) at var(--spot-x) var(--spot-y), #000 0%, #000 55%, rgb(0 0 0 / 0.55) 75%, transparent 100%);
  mask-image: radial-gradient(circle var(--spot-r) at var(--spot-x) var(--spot-y), #000 0%, #000 55%, rgb(0 0 0 / 0.55) 75%, transparent 100%);
}
/* The reveal has finished: no mask left to draw. */
.is-settled .profile-reveal__lens {
  -webkit-mask-image: none;
  mask-image: none;
}

/* ---- Ring: a faint accent glow along the spotlight's soft edge ---- */
.profile-reveal__ring {
  background: radial-gradient(circle var(--spot-r) at var(--spot-x) var(--spot-y), transparent 58%, rgb(var(--accent-rgb) / var(--ring-alpha)) 80%, transparent 100%);
  transition: opacity 0.4s ease;
}
.is-settled .profile-reveal__ring {
  opacity: 0;
}

/* ---- Toggle: shown on hover and keyboard focus, always on touch screens ---- */
.profile-reveal__toggle {
  opacity: 0;
}
.profile-reveal:hover .profile-reveal__toggle,
.profile-reveal__toggle:focus-visible,
.is-revealed .profile-reveal__toggle {
  opacity: 1;
}
@media (hover: none) {
  .profile-reveal__toggle {
    opacity: 1;
  }
}
</style>
