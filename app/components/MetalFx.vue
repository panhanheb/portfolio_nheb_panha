<template>
  <div
    ref="root"
    :class="mode === 'metal' ? 'metal-fx-root' : mode === 'fallback' ? 'metal-fx-fallback' : undefined"
    :data-variant="mode === 'metal' ? variant : undefined"
    :data-shape="mode === 'metal' ? kind : undefined"
    :data-theme="mode === 'metal' ? theme : undefined"
    :data-paused="mode === 'metal' && paused ? 'true' : undefined"
    :data-normalize="mode === 'metal' ? String(normalizeHostStyles) : undefined"
    :data-metal-fx-unsupported="mode === 'fallback' ? '' : undefined"
    :style="rootStyle"
  >
    <template v-if="mode === 'metal'">
      <canvas ref="canvas" class="metal-fx-canvas" :style="{ position: 'absolute', inset: 0, width: '100%', height: '100%' }" />
      <div class="metal-fx-inner" aria-hidden="true" :style="{ position: 'absolute', inset: '3px' }" />
      <div
        ref="glowLayer"
        aria-hidden="true"
        :style="{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 3, borderRadius: 'inherit', display: disableGlow ? 'none' : undefined }"
      />
      <div v-if="innerShadow" ref="rimLayer" aria-hidden="true" :style="{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 }" />
    </template>
    <!-- The same element in every mode, so the wrapped child is never re-created. -->
    <div ref="content" :class="mode === 'metal' ? 'metal-fx-content' : undefined" :style="mode === 'metal' ? undefined : { display: 'contents' }">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// Vue port of the metal-fx 2.0.11 MetalFx React component (https://libraries.dev/metal.html):
// wraps one element in a real-time WebGL liquid-metal ring with a wandering glow. The engine
// (utils/metalFx/core.js) is loaded after mount; until then, and where WebGL2 is missing, the
// child shows as it is.
//
// Same props as the React version, except `reflectionTargets`, `mask` and `glowMode` (used
// for metal text and neighbour reflections, not ported). Differences: `theme="auto"` (the
// default here) follows the site's dark mode, a `dark` class on <html> or on any ancestor;
// with prefers-reduced-motion the metal holds still on one frame; and the canvas follows the
// layout size, so a transform on an ancestor (an entrance scale) leaves it sharp.
//
// Every instance on a page shares one GL context and one preset (the engine's design), and
// the context is released when the last instance unmounts, so keep an instance mounted
// rather than re-creating it often. The engine loads once the page is idle, and the shader
// is compiled in the background first (utils/metalFx/warm.ts), so neither holds the page.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { GlowHandles, MetalFxInstance, MetalFxPreset, MetalFxVariant, PresetTheme, RimHandles, RimOptions } from '~/utils/metalFx/core'
import { cornerRadius, metalKind, metalStrength, parseRadius, resolveMetalTheme, rimOptions, type MetalFxTheme } from '~/utils/metalFx/options'
import { warmMetalShaders, whenPageIdle } from '~/utils/metalFx/warm'

type MetalCore = typeof import('~/utils/metalFx/core')

const props = withDefaults(defineProps<{
  /** 'button' (pill, 1 px ring) or 'circle' (compact circle, 2 px ring). */
  variant?: MetalFxVariant
  preset?: MetalFxPreset
  /** Background the metal sits on; 'auto' follows the site theme. */
  theme?: MetalFxTheme
  /** 0..1, multiplies the shader opacity and the glow alpha. */
  strength?: number
  /** Extra multiplier on the glow only. */
  glowGain?: number
  /** Freezes the shader on its current frame. */
  paused?: boolean
  /** Px; read from the wrapped element when left out. */
  borderRadius?: number
  /** Strips the child's own background, border and shadow so the metal frame shows. */
  normalizeHostStyles?: boolean
  disableGlow?: boolean
  /** Light rim along the ring's top inside edge; true for the defaults. */
  innerShadow?: boolean | Partial<RimOptions>
  shaderScale?: number
  ringCssPx?: number
  scale?: number
}>(), {
  variant: 'button',
  preset: 'chromatic',
  theme: 'auto',
  strength: 1,
  glowGain: 1,
  paused: false,
  borderRadius: undefined,
  normalizeHostStyles: true,
  disableGlow: false,
  innerShadow: false,
  shaderScale: undefined,
  ringCssPx: undefined,
  scale: 1,
})

const emit = defineEmits<{
  /** The first metal frame is on screen (never fires without WebGL2). */
  ready: []
}>()

const root = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const glowLayer = ref<HTMLElement | null>(null)
const rimLayer = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)

const core = shallowRef<MetalCore | null>(null)
/** 'pending' until the engine loads, then 'metal', or 'fallback' without WebGL2. */
const mode = ref<'pending' | 'metal' | 'fallback'>('pending')
const ready = ref(false)
const pageDark = ref(false)
const reducedMotion = ref(false)

const kind = computed(() => metalKind(props.variant))
const theme = computed<PresetTheme>(() => resolveMetalTheme(props.theme, pageDark.value))
const paused = computed(() => props.paused || reducedMotion.value)

// The glow callback reads the theme through this box, as the React component's ref.
const themeRef: { current: PresetTheme } = { current: 'dark' }
watch(theme, (value) => { themeRef.current = value }, { immediate: true })

const rootStyle = computed(() => {
  if (mode.value !== 'metal') return { display: 'inline-flex' }
  return {
    '--mfx-strength': String(metalStrength(props.strength)),
    opacity: ready.value ? 1 : 0,
    visibility: ready.value ? 'visible' : 'hidden',
    transition: ready.value ? 'opacity 0.15s ease-out' : 'none',
  } as Record<string, string | number>
})

let instance: MetalFxInstance | null = null
let teardown: (() => void) | null = null
let wrapperRadius = 0

function ringRadius(width: number, height: number): number {
  const child = content.value?.firstElementChild
  const childRadius = child ? parseRadius(getComputedStyle(child).borderTopLeftRadius) : null
  return cornerRadius(kind.value, width, height, props.borderRadius, childRadius, wrapperRadius)
}

function applyRadius(el: HTMLElement, radius: number) {
  el.style.setProperty('--mfx-radius', `${radius}px`)
  el.style.borderRadius = `${radius}px`
}

// The React component's layout effect: one engine instance, its glow, rim and observers.
function setup(m: MetalCore) {
  const el = root.value
  const host = canvas.value
  const glowEl = glowLayer.value
  if (!el || !host) return

  wrapperRadius = (() => {
    const r = Number.parseFloat(getComputedStyle(el).borderTopLeftRadius)
    return Number.isFinite(r) ? r : 0
  })()
  // Layout size, not the on-screen rect: an ancestor's entrance scale (a CSS transform) would
  // otherwise size the canvas small for good, since a ResizeObserver never reports transforms.
  const measure = () => {
    const cssWidth = Math.max(1, Math.round(el.offsetWidth || el.getBoundingClientRect().width))
    const cssHeight = Math.max(1, Math.round(el.offsetHeight || el.getBoundingClientRect().height))
    return { cssWidth, cssHeight, cornerRadius: ringRadius(cssWidth, cssHeight) }
  }
  const first = measure()
  const shapeKind = kind.value

  let glow: GlowHandles | null = null
  let rim: RimHandles | null = null
  const inst = m.createInstance({
    onComposite: () => {
      if (instance && glow) m.deformGlow(glow, instance.deform)
      if (instance && rim) m.deformInnerShadow(rim, instance.deform)
    },
    hostCanvas: host,
    cssWidth: first.cssWidth,
    cssHeight: first.cssHeight,
    cornerRadius: first.cornerRadius,
    kind: shapeKind,
    paused: paused.value,
    shaderScale: props.shaderScale,
    ringCssPx: props.ringCssPx,
    scale: props.scale,
    mask: null,
    onFirstCopy: () => {
      ready.value = true
      emit('ready')
    },
  })
  instance = inst
  applyRadius(el, first.cornerRadius)

  const geometry = (size: ReturnType<typeof measure>) => ({
    width: size.cssWidth,
    height: size.cssHeight,
    cornerRadius: size.cornerRadius,
    kind: shapeKind,
    scale: props.scale,
  })
  if (glowEl) glow = m.createGlow(glowEl, geometry(first))
  const rebuildGlow = (size: ReturnType<typeof measure>) => {
    if (!glowEl) return
    const previous = glow
    glowEl.innerHTML = ''
    glow = m.createGlow(glowEl, geometry(size))
    if (previous) m.carryGlowState(previous, glow)
    if (instance && glow) m.glowRegistry.set(instance, { handles: glow, themeRef })
  }
  const rebuildRim = (size: ReturnType<typeof measure>) => {
    m.destroyInnerShadow(rim)
    rim = null
    const options = rimOptions(props.innerShadow, m.RIM_DEFAULTS)
    if (!rimLayer.value || !instance || !options) return
    rim = m.createInnerShadow(rimLayer.value, { width: size.cssWidth, height: size.cssHeight, cornerRadius: size.cornerRadius, kind: shapeKind, ring: instance.ringCssPx }, options)
  }
  rebuildRim(first)

  // Resizes are batched into one frame, and ignored below half a pixel.
  let frame = 0
  let last = first
  const resizer = new ResizeObserver(() => {
    if (frame !== 0) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const size = measure()
      if (!instance) return
      if (Math.abs(size.cssWidth - last.cssWidth) < 0.5 && Math.abs(size.cssHeight - last.cssHeight) < 0.5
        && Math.abs(size.cornerRadius - last.cornerRadius) < 0.5) return
      last = size
      m.updateInstance(instance, { cssWidth: size.cssWidth, cssHeight: size.cssHeight, cornerRadius: size.cornerRadius })
      applyRadius(el, size.cornerRadius)
      rebuildGlow(size)
      rebuildRim(size)
    })
  })
  resizer.observe(el)

  // A move to a screen with another pixel ratio re-sizes the canvases.
  let dprQuery: MediaQueryList | null = null
  const onDprChange = () => {
    if (instance && m.refreshInstanceDpr(instance)) {
      const size = measure()
      rebuildGlow(size)
      rebuildRim(size)
    }
    watchDpr()
  }
  const watchDpr = () => {
    dprQuery?.removeEventListener('change', onDprChange)
    dprQuery = typeof window.matchMedia === 'function' ? window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`) : null
    dprQuery?.addEventListener('change', onDprChange)
  }
  watchDpr()

  const unsubscribe = m.subscribeGlowConfig((rebuild) => {
    if (rebuild && instance) rebuildGlow(measure())
  })

  const visibility = new IntersectionObserver((entries) => {
    if (instance) for (const entry of entries) m.setInstanceVisible(instance, entry.isIntersecting)
  }, { rootMargin: '64px' })
  visibility.observe(el)

  if (glow) {
    m.glowRegistry.set(inst, { handles: glow, themeRef })
    m.queueGlow(inst)
  }
  m.acquireCursorLight()
  m.exposeDebug()

  teardown = () => {
    m.releaseCursorLight()
    m.destroyInnerShadow(rim)
    rim = null
    resizer.disconnect()
    dprQuery?.removeEventListener('change', onDprChange)
    visibility.disconnect()
    unsubscribe()
    if (frame !== 0) cancelAnimationFrame(frame)
    m.glowRegistry.delete(inst)
    m.unqueueGlow(inst)
    m.destroyInstance(inst)
    instance = null
    glow = null
    if (glowEl) glowEl.innerHTML = ''
  }
}

function stop() {
  teardown?.()
  teardown = null
}

// The React effects, applied to the live instance.
watch([() => props.preset, theme, core], ([preset, presetTheme, m]) => {
  if (m && mode.value === 'metal') m.setSharedPreset(preset, presetTheme)
})
watch(paused, (value) => { if (instance && core.value) core.value.updateInstance(instance, { paused: value }) })
watch([() => props.shaderScale, () => props.ringCssPx, () => props.scale], ([shaderScale, ringCssPx, scale]) => {
  if (!instance || !core.value) return
  core.value.updateInstance(instance, {
    ...(shaderScale !== undefined ? { shaderScale } : {}),
    ...(ringCssPx !== undefined ? { ringCssPx } : {}),
    ...(scale !== undefined ? { scale } : {}),
  })
})
const applyStrength = () => {
  if (instance && core.value) {
    core.value.updateInstance(instance, { opacityMul: metalStrength(props.strength), glowGain: Math.max(0, props.glowGain) })
  }
}
watch([() => props.strength, () => props.glowGain, () => props.variant], applyStrength)
watch([() => props.borderRadius, theme, () => props.variant, kind], () => {
  const el = root.value
  if (!el || !instance || !core.value) return
  const radius = ringRadius(instance.cssWidth, instance.cssHeight)
  core.value.updateInstance(instance, { cornerRadius: radius })
  applyRadius(el, radius)
})
// The instance is built for one shape; another variant shape builds a new one.
watch(kind, async () => {
  if (!core.value || mode.value !== 'metal') return
  stop()
  ready.value = false
  await nextTick()
  start(core.value)
})

function start(m: MetalCore) {
  setup(m)
  m.setSharedPreset(props.preset, theme.value)
  applyStrength()
}

let unmounted = false
const cleanups: Array<() => void> = []

onMounted(() => {
  const el = root.value
  if (!el) return

  const html = document.documentElement
  const readTheme = () => { pageDark.value = !!el.closest('.dark') }
  readTheme()
  const themeObserver = new MutationObserver(readTheme)
  themeObserver.observe(html, { attributes: true, attributeFilter: ['class'] })
  cleanups.push(() => themeObserver.disconnect())

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const readMotion = () => { reducedMotion.value = motion.matches }
  readMotion()
  motion.addEventListener('change', readMotion)
  cleanups.push(() => motion.removeEventListener('change', readMotion))

  // Load and start in quiet moments: next to the page's other start-up work (the particle
  // backgrounds) the first metal frames cost one ~190 ms long task; later they cost none.
  whenPageIdle().then(() => import('~/utils/metalFx/core')).then(
    async (m) => {
      if (unmounted) return
      // No WebGL2, or a GPU too slow to compile the shader in time: keep the plain child.
      if (!m.isMetalFxSupported() || !(await warmMetalShaders(m.VERTEX_SHADER, m.FRAGMENT_SHADER))) {
        if (!unmounted) mode.value = 'fallback'
        return
      }
      await whenPageIdle()
      if (unmounted) return
      core.value = m
      mode.value = 'metal'
      await nextTick()
      if (unmounted) return
      try {
        start(m)
      } catch {
        // A GL failure (no context, a shader that does not compile) leaves the plain child.
        stop()
        mode.value = 'fallback'
      }
    },
    () => {
      // Without the engine the wrapped element just shows as it is.
      mode.value = 'fallback'
    },
  )
})

onBeforeUnmount(() => {
  unmounted = true
  stop()
  for (const cleanup of cleanups) cleanup()
})
</script>
