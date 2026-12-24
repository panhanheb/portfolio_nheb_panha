<template>
  <div
    ref="root"
    class="border-beam"
    :data-beam="id"
    :data-active="shown && !fading ? '' : undefined"
    :data-fading="fading ? '' : undefined"
    :data-paused="paused ? '' : undefined"
    :style="rootStyle"
    @animationend="onAnimationEnd"
  >
    <slot />
    <div data-beam-bloom aria-hidden="true" />
  </div>
</template>

<script setup lang="ts">
// Vue port of the border-beam React component (https://libraries.dev/beam.html): wraps one
// element and rides an animated glow around its border. The stylesheet comes from the
// package's own generator (utils/borderBeam/core.js), loaded after mount so it stays off the
// first paint; until it arrives the wrapped element simply shows without the glow.
//
// Same props as the React version. Differences: `theme="auto"` (the default here) follows
// the site's dark mode, a `dark` class on <html> or on any ancestor; with
// prefers-reduced-motion the beam stays off; and beams can nest (see ownBloomOnly).
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch, watchEffect } from 'vue'
import type { BorderBeamColorVariant, BorderBeamSize } from '~/utils/borderBeam/core'
import {
  beamId,
  beamStrength,
  beamStyleOptions,
  isPulseSize,
  ownBloomOnly,
  parseRadius,
  pulseGlowScale,
  resolveBeamTheme,
  type BorderBeamTheme,
} from '~/utils/borderBeam/options'

type BeamCore = typeof import('~/utils/borderBeam/core')

const props = withDefaults(defineProps<{
  /** 'sm' | 'md' | 'line' rotate; 'pulse-inner' | 'pulse-outside' breathe. */
  size?: BorderBeamSize
  colorVariant?: BorderBeamColorVariant
  /** Background the beam sits on; 'auto' follows the site theme. */
  theme?: BorderBeamTheme
  /** Turns off the hue shift (always off for 'mono'). */
  staticColors?: boolean
  /** Seconds per turn (or per breath for the pulse types). */
  duration?: number
  /** False fades the beam out; true fades it back in. */
  active?: boolean
  /** Px; read from the wrapped element when left out. */
  borderRadius?: number
  brightness?: number
  saturation?: number
  hueRange?: number
  glowSize?: number
  /** 0..1, glow intensity. Only the beam layers, never the wrapped element. */
  strength?: number
}>(), {
  size: 'md',
  colorVariant: 'colorful',
  theme: 'auto',
  staticColors: false,
  duration: undefined,
  active: true,
  borderRadius: undefined,
  brightness: undefined,
  saturation: undefined,
  hueRange: 30,
  glowSize: 1,
  strength: 1,
})

const emit = defineEmits<{
  /** The fade-in finished. */
  activate: []
  /** The fade-out finished. */
  deactivate: []
}>()

const id = beamId(useId())
const root = ref<HTMLElement | null>(null)
const core = shallowRef<BeamCore | null>(null)

const shown = ref(props.active)
const fading = ref(false)
const inView = ref(true)
const pageDark = ref(false)
const reducedMotion = ref(false)
const detectedRadius = ref<number | null>(null)
const glowScale = ref({ x: 1, y: 1 })

const theme = computed(() => resolveBeamTheme(props.theme, pageDark.value))

const styleOptions = computed(() => {
  if (!core.value) return null
  return beamStyleOptions(
    {
      size: props.size,
      colorVariant: props.colorVariant,
      staticColors: props.staticColors,
      duration: props.duration,
      borderRadius: props.borderRadius,
      brightness: props.brightness,
      saturation: props.saturation,
      hueRange: props.hueRange,
      glowSize: props.glowSize,
    },
    theme.value,
    id,
    detectedRadius.value,
    core.value,
  )
})

const css = computed(() => (core.value && styleOptions.value ? ownBloomOnly(core.value.beamStyles(styleOptions.value)) : ''))

const pulseConfig = computed(() => {
  const options = styleOptions.value
  if (!core.value || !options || !isPulseSize(options.size)) return null
  return core.value.beamPulseConfig(options.size, options.theme, options.duration, options.hueRange, options.staticColors, id)
})

// Off screen (and with reduced motion) every beam animation holds still.
const paused = computed(() => shown.value && !fading.value && (!inView.value || reducedMotion.value))

const rootStyle = computed(() => ({
  '--beam-strength': beamStrength(props.strength),
  ...(props.size === 'pulse-outside' ? { '--pulse-glow-sx': glowScale.value.x, '--pulse-glow-sy': glowScale.value.y } : {}),
}))

// `active` drives a fade: on shows the beam at once, off waits for the fade-out to end.
watch(
  () => [props.active, shown.value, fading.value] as const,
  ([active, isShown, isFading]) => {
    if (active && !isShown && !isFading) shown.value = true
    else if (!active && isShown && !isFading) fading.value = true
  },
  { immediate: true },
)

function onAnimationEnd(event: AnimationEvent) {
  if (event.animationName === `beam-fade-out-${id}`) {
    shown.value = false
    fading.value = false
    emit('deactivate')
  } else if (event.animationName === `beam-fade-in-${id}`) {
    emit('activate')
  }
}

// One <style> per instance, as the React component renders; every selector carries the id.
let styleEl: HTMLStyleElement | null = null
watch(css, (text) => {
  if (!text) return
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.dataset.borderBeam = id
    document.head.append(styleEl)
  }
  styleEl.textContent = text
})

// The pulse types are driven from JS: a shared 30 fps loop eases custom properties.
watchEffect((onCleanup) => {
  const el = root.value
  const config = pulseConfig.value
  if (!el || !config || !core.value || !(shown.value || fading.value) || !inView.value || reducedMotion.value) return
  onCleanup(core.value.runBeamPulse(el, config))
})

let unmounted = false
const cleanups: Array<() => void> = []

function wrapped(el: HTMLElement | null): Element | null {
  const child = el?.firstElementChild
  return child && !child.hasAttribute('data-beam-bloom') ? child : null
}

function readGlowScale() {
  const child = wrapped(root.value)
  if (props.size !== 'pulse-outside' || !child) return
  const { width, height } = child.getBoundingClientRect()
  if (!width || !height) return
  const next = pulseGlowScale(width, height)
  if (next.x !== glowScale.value.x || next.y !== glowScale.value.y) glowScale.value = next
}
watch(() => props.size, readGlowScale)

onMounted(() => {
  const el = root.value
  if (!el) return

  // Dark when any ancestor has the `dark` class, as Tailwind reads it (the hero sets its own).
  const html = document.documentElement
  const readTheme = () => {
    pageDark.value = !!el.closest('.dark')
  }
  readTheme()
  const themeObserver = new MutationObserver(readTheme)
  themeObserver.observe(html, { attributes: true, attributeFilter: ['class'] })
  cleanups.push(() => themeObserver.disconnect())

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const readMotion = () => {
    reducedMotion.value = motion.matches
  }
  readMotion()
  motion.addEventListener('change', readMotion)
  cleanups.push(() => motion.removeEventListener('change', readMotion))

  // The glow follows the wrapped element's rounding, and 'pulse-outside' scales with its size.
  const resizer = new ResizeObserver(readGlowScale)
  const measure = () => {
    const child = wrapped(el)
    if (!child) return
    const radius = parseRadius(getComputedStyle(child).borderTopLeftRadius)
    if (radius !== null) detectedRadius.value = radius
    resizer.disconnect()
    resizer.observe(child)
  }
  measure()
  const childObserver = new MutationObserver(measure)
  childObserver.observe(el, { childList: true })
  cleanups.push(() => childObserver.disconnect(), () => resizer.disconnect())

  // Start a little before the beam scrolls into view.
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) inView.value = entry.isIntersecting
  }, { rootMargin: '256px' })
  visibility.observe(el)
  cleanups.push(() => visibility.disconnect())

  import('~/utils/borderBeam/core').then(
    (module) => {
      if (!unmounted) core.value = module
    },
    () => {
      // Without the generator the wrapped element just shows as it is.
    },
  )
})

onBeforeUnmount(() => {
  unmounted = true
  for (const cleanup of cleanups) cleanup()
  styleEl?.remove()
  styleEl = null
})
</script>

<style scoped>
/* The beam's stylesheet clips the wrapper, which would also hide the wrapped element's focus
   ring. Every beam layer clips itself to the rounded box, so nothing else shows. */
.border-beam:focus-within {
  overflow: visible;
}
</style>
