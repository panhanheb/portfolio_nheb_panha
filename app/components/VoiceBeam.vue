<template>
  <div
    ref="root"
    :data-voice-beam="id"
    :data-voice-type="type"
    data-voice-look="glow"
    data-voice-halfres=""
    :data-active="shown && !fading ? '' : undefined"
    :data-fading="fading ? '' : undefined"
    :data-paused="shown && !fading && (!inView || paused) ? '' : undefined"
    :data-listening="stream ? '' : undefined"
    :style="rootStyle"
    @animationend="onAnimationEnd"
  >
    <slot />
    <!-- The layers the engine draws into, in its order; it finds them with `:scope >`. -->
    <template v-if="options">
      <div data-voice-beam-bloom />
      <template v-if="options.distortion > 0">
        <div data-voice-beam-warp="inner" />
        <div data-voice-beam-warp="bloom" />
      </template>
      <canvas v-if="!canvasFilter" data-voice-beam-band-halo aria-hidden="true" />
      <canvas data-voice-beam-band aria-hidden="true" />
      <div v-if="options.coreLight > 0" data-voice-beam-core><div /></div>
      <!-- Drifting noise that displaces the glow sideways; the engine drives it per frame. -->
      <svg v-if="options.distortion > 0" aria-hidden="true" width="0" height="0" style="position: absolute; pointer-events: none">
        <filter :id="`vb-distort-${id}`" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" :baseFrequency="turbulenceFrequency(options.distortionDetail)" numOctaves="2" seed="7" result="noise" />
          <feOffset in="noise" dx="0" dy="0" result="moved" />
          <feColorMatrix in="moved" type="matrix" values="1 0 0 0 0  0 0 0 0 0.5  0 0 0 0 0  0 0 0 0 1" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </template>
  </div>
</template>

<script setup lang="ts">
// Vue port of the voice-glow React component (https://libraries.dev/voice.html): wraps one
// element and lays a sound-reactive glow along its bottom edge. The drawing is the package's
// own engine (utils/voiceGlow/core.js), loaded after mount; until it arrives the wrapped
// element shows as it is. Only the default 'glow' look is ported.
//
// Driven by a microphone `stream`, or by `level` (a number or a per-frame getter). Additions:
// `processing` gathers the glow into a beam that sweeps the edge while work is in progress
// (built on the engine's public `motion` input), and `theme="auto"` (the default here)
// follows the site's dark mode rather than the system setting.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch, watchEffect } from 'vue'
import type { BandColors, VoiceBeamColorVariant, VoiceBeamMotion, VoiceBeamType, VoiceTheme } from '~/utils/voiceGlow/core'
import { approach, parseRadius, processingMotion, resolveVoiceTheme, turbulenceFrequency, voiceId, voiceOptions } from '~/utils/voiceGlow/options'

type VoiceCore = typeof import('~/utils/voiceGlow/core')

const props = withDefaults(defineProps<{
  /** Geometry preset: a ~350px chat input, a ~150x44 pill or the bottom of a phone screen. */
  type?: VoiceBeamType
  /** Microphone stream to react to; wins over `level`. */
  stream?: MediaStream | null
  /** 0..1, a number or a getter sampled every frame. */
  level?: number | (() => number)
  /** Gathers the glow into a beam that sweeps the edge while work is in progress. */
  processing?: boolean
  /** Moves the whole glow yourself (wins over `processing`); a getter is sampled every frame. */
  motion?: VoiceBeamMotion | (() => VoiceBeamMotion | null | undefined) | null
  colorVariant?: VoiceBeamColorVariant
  /** Up to 7 lobe colours. */
  colors?: string[]
  bandColors?: Partial<BandColors>
  /** Input gain, noise gate, rise and settle times (s). */
  sensitivity?: number
  threshold?: number
  attack?: number
  release?: number
  /** Shape of the reaction: height, width, sideways drift (px/s), contour hump (px), resting glow. */
  reach?: number
  spread?: number
  flow?: number
  bend?: number
  idle?: number
  /** Background the glow sits on; 'auto' follows the site theme. */
  theme?: VoiceTheme | 'auto'
  /** 0..1, effect opacity (never the wrapped element). */
  strength?: number
  /** False fades the glow out; true fades it back in. */
  active?: boolean
  paused?: boolean
  /** Sizes the whole effect. */
  scale?: number
  /** Px; read from the wrapped element when left out. */
  borderRadius?: number
}>(), {
  type: 'default',
  stream: null,
  level: 0,
  processing: false,
  motion: null,
  colorVariant: 'colorful',
  colors: undefined,
  bandColors: undefined,
  sensitivity: undefined,
  threshold: undefined,
  attack: undefined,
  release: undefined,
  reach: undefined,
  spread: undefined,
  flow: undefined,
  bend: undefined,
  idle: undefined,
  theme: 'auto',
  strength: undefined,
  active: true,
  paused: false,
  scale: undefined,
  borderRadius: undefined,
})

const emit = defineEmits<{
  /** The fade-in finished. */
  activate: []
  /** The fade-out finished. */
  deactivate: []
}>()

const id = voiceId(useId())
const root = ref<HTMLElement | null>(null)
const core = shallowRef<VoiceCore | null>(null)

const shown = ref(props.active)
const fading = ref(false)
const inView = ref(true)
const pageDark = ref(false)
const reducedMotion = ref(false)
const detectedRadius = ref<number | null>(null)
const area = ref(0)

const canvasFilter = computed(() => core.value?.canvasFilterSupported ?? true)

const options = computed(() => {
  if (!core.value) return null
  return voiceOptions(
    id,
    {
      type: props.type,
      colorVariant: props.colorVariant,
      colors: props.colors,
      bandColors: props.bandColors,
      sensitivity: props.sensitivity,
      threshold: props.threshold,
      attack: props.attack,
      release: props.release,
      reach: props.reach,
      spread: props.spread,
      flow: props.flow,
      bend: props.bend,
      idle: props.idle,
      strength: props.strength,
      paused: props.paused,
      scale: props.scale,
      borderRadius: props.borderRadius,
    },
    {
      theme: resolveVoiceTheme(props.theme, pageDark.value),
      detectedRadius: detectedRadius.value,
      area: area.value,
      reducedMotion: reducedMotion.value,
    },
    core.value,
  )
})

const css = computed(() => (core.value && options.value ? core.value.voiceStyles(options.value.style) : ''))

const rootStyle = computed(() => ({
  // Keeps the glow's layers stacked inside the wrapper, under whatever follows it.
  isolation: 'isolate' as const,
  ...(options.value ? { '--voice-strength': options.value.strength } : {}),
}))

// `active` drives a fade: on shows the glow at once, off waits for the fade-out to end.
watch(
  () => [props.active, shown.value, fading.value] as const,
  ([active, isShown, isFading]) => {
    if (active && !isShown && !isFading) shown.value = true
    else if (!active && isShown && !isFading) fading.value = true
  },
  { immediate: true },
)
// Coming back on starts from silence, not from the level it had when it went off.
watch(() => props.active, (now, before) => {
  if (now && !before && root.value && core.value) core.value.resetVoiceLevel(root.value)
})

function onAnimationEnd(event: AnimationEvent) {
  if (event.animationName === `vb-fade-out-${id}`) {
    shown.value = false
    fading.value = false
    emit('deactivate')
  } else if (event.animationName === `vb-fade-in-${id}`) {
    emit('activate')
  }
}

// One <style> per instance, as the React component renders; every selector carries the id.
let styleEl: HTMLStyleElement | null = null
watch(css, (text) => {
  if (!text) return
  if (!styleEl) {
    styleEl = document.createElement('style')
    // Not `data-voice-beam`: the stylesheet's own selectors target that attribute.
    styleEl.dataset.voiceBeamStyle = id
    document.head.append(styleEl)
  }
  styleEl.textContent = text
})

// `processing` eases the gather in and out (about a third of a second) and sweeps the beam.
let gather = 0
let lastFrame = 0
let sweepStart = 0
function currentMotion(): VoiceBeamMotion | null | undefined {
  if (props.motion) return typeof props.motion === 'function' ? props.motion() : props.motion
  const now = performance.now()
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0
  lastFrame = now
  const target = props.processing ? 1 : 0
  if (target === 1 && gather === 0) sweepStart = now
  gather = approach(gather, target, 3, dt)
  const eased = gather * gather * (3 - 2 * gather)
  return processingMotion(eased, (now - sweepStart) / 1000)
}

function currentLevel(): number {
  const level = props.level
  return typeof level === 'function' ? level() : level
}

// The engine steps every instance from one shared animation frame; restart it whenever its
// config, the stream or the visibility changes (the level and motion are read per frame).
watchEffect((onCleanup) => {
  const el = root.value
  const engine = core.value
  const config = options.value?.driver
  if (!el || !engine || !config || !(shown.value || fading.value) || !inView.value) return
  onCleanup(engine.runVoiceDriver(el, config, { stream: props.stream, getLevel: currentLevel, getMotion: currentMotion }))
}, { flush: 'post' })

let unmounted = false
const cleanups: Array<() => void> = []

onMounted(() => {
  const el = root.value
  if (!el) return

  // Dark when any ancestor has the `dark` class, as Tailwind reads it.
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

  // The glow follows the wrapped element's rounding.
  const measure = () => {
    const child = el.firstElementChild
    if (!child || [...child.attributes].some(a => a.name.startsWith('data-voice-beam'))) return
    const radius = parseRadius(getComputedStyle(child).borderTopLeftRadius)
    if (radius !== null) detectedRadius.value = radius
  }
  measure()
  const childObserver = new MutationObserver(measure)
  childObserver.observe(el, { childList: true })
  cleanups.push(() => childObserver.disconnect())

  // Start a little before the glow scrolls into view.
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) inView.value = entry.isIntersecting
  }, { rootMargin: '256px' })
  visibility.observe(el)
  cleanups.push(() => visibility.disconnect())

  import('~/utils/voiceGlow/core').then(
    (module) => {
      if (unmounted) return
      // Safari only: large elements skip the distortion, so the engine needs the area there.
      if (module.isWebKitOnly) {
        const readArea = () => {
          area.value = el.clientWidth * el.clientHeight
        }
        readArea()
        const resizer = new ResizeObserver(readArea)
        resizer.observe(el)
        cleanups.push(() => resizer.disconnect())
      }
      core.value = module
    },
    () => {
      // Without the engine the wrapped element just shows as it is.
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
