// Scene composable for the particle background: checks WebGL, loads three.js on demand, runs the
// frame loop and stops it whenever the canvas can't be seen, and frees everything on unmount.
// Call it from a component's setup with the element to draw into and the resolved config.
import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { ParticleConfig, ParticleState, PointerValues, ShapeStyle } from '../../types/particle.types'
import { interactionConfig, morphTiming, particleSeed, styleMotion } from '../../config/particle.config'
import { generateParticleSeeds, generateShape } from '../../utils/particles/geometry'
import type { createParticleRenderer as CreateRenderer } from '../../utils/particles/renderer'
import { firstShape, useParticleAnimation } from './useParticleAnimation'
import { useParticleInteraction } from './useParticleInteraction'
import { detectDeviceTier, particleCountFor, probeWebGL, readDeviceEnv, useParticlePerformance } from './useParticlePerformance'

const IDLE_POINTER: PointerValues = { x: 0, y: 0, strength: 0, parallaxX: 0, parallaxY: 0 }
/** Motion phase of the still frame shown with reduced motion: some deformation, mid-breath. */
const STILL_PHASE = 4

/** Runs `task` when the browser is idle (or soon, where requestIdleCallback is missing). Returns a cancel function. */
function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, { timeout: 2000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(task, 60)
  return () => window.clearTimeout(id)
}

interface Session {
  apply: (config: ParticleConfig) => void
  dispose: (contextLost?: boolean) => void
}

export function useParticleScene(stage: Ref<HTMLElement | null>, config: Ref<ParticleConfig>) {
  const state = ref<ParticleState>('idle')
  let session: Session | null = null
  // Bumped by every stop(), so a start that is still loading three.js gives up.
  let generation = 0

  async function start() {
    const el = stage.value
    if (!el) return
    const run = ++generation
    const probe = probeWebGL()
    if (!probe.supported) {
      state.value = 'fallback'
      return
    }
    state.value = 'loading'
    let createRenderer: typeof CreateRenderer
    try {
      createRenderer = (await import('../../utils/particles/renderer')).createParticleRenderer
    } catch {
      if (run === generation) state.value = 'fallback'
      return
    }
    if (run !== generation) return
    try {
      session = createSession(el, createRenderer, probe.gpu)
    } catch {
      session = null
      state.value = 'fallback'
    }
  }

  function stop() {
    generation++
    session?.dispose()
    session = null
  }

  function fail(contextLost: boolean) {
    session?.dispose(contextLost)
    session = null
    generation++
    state.value = 'fallback'
  }

  function createSession(el: HTMLElement, createRenderer: typeof CreateRenderer, gpu: string): Session {
    const initial = config.value
    const tier = detectDeviceTier(readDeviceEnv(gpu))
    const capacity = initial.responsive ? particleCountFor(initial.particleCount, tier) : initial.particleCount
    el.dataset.tier = initial.responsive ? tier : 'fixed'
    el.dataset.particles = String(capacity)

    // Shapes are built once per style and kept; the next `morph` shape is built while idle.
    const { seeds, directions } = generateParticleSeeds(capacity, particleSeed)
    const shapes = new Map<ShapeStyle, Float32Array>()
    const shapeOf = (style: ShapeStyle) => {
      let positions = shapes.get(style)
      if (!positions) {
        positions = generateShape(style, capacity, particleSeed)
        shapes.set(style, positions)
      }
      return positions
    }
    const idleTasks = new Set<() => void>()

    const renderer = createRenderer(el, {
      capacity,
      seeds,
      directions,
      initial: shapeOf(firstShape(initial.style, initial.sequence)),
      config: initial,
      onContextLost: () => fail(true),
      onShaderError: () => fail(false),
    })

    const animation = useParticleAnimation({
      style: initial.style,
      sequence: initial.sequence,
      timing: morphTiming,
      motion: styleMotion,
      prepare: (style) => {
        if (shapes.has(style)) return
        const cancel = whenIdle(() => {
          idleTasks.delete(cancel)
          if (!disposed) shapeOf(style)
        })
        idleTasks.add(cancel)
      },
      upload: (slot, style) => renderer.setShape(slot, shapeOf(style)),
    })

    let interaction = initial.interactive ? useParticleInteraction(el, interactionConfig) : null

    const governor = initial.responsive
      ? useParticlePerformance({
          capacity,
          onChange: (count, pixelScale) => {
            renderer.setDrawCount(count)
            renderer.setPixelScale(pixelScale)
            el.dataset.particles = String(count)
          },
          onSample: (fps) => {
            el.dataset.fps = fps.toFixed(0)
          },
        })
      : null

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = media.matches
    let inView = true
    let disposed = false
    let raf = 0
    let last = 0
    let phase = 0

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const raw = last ? (now - last) / 1000 : 0
      last = now
      governor?.sample(raw)
      // Cap the step, so a long frame moves things a little instead of jumping.
      const dt = Math.min(raw, 0.05)
      phase += dt * config.value.speed
      const frame = animation.update(dt)
      const pointer = interaction ? interaction.update(dt) : IDLE_POINTER
      renderer.update(phase, dt, frame, pointer)
      renderer.render()
    }

    function play() {
      if (raf) return
      last = 0
      governor?.resume()
      raf = requestAnimationFrame(loop)
      state.value = 'running'
    }

    function pause(next: ParticleState = 'paused') {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      state.value = next
    }

    /** Reduced motion: one still frame of the formed shape, redrawn only on resize. */
    function still() {
      pause('static')
      animation.settle()
      renderer.update(STILL_PHASE, 0, animation.update(0), IDLE_POINTER)
      renderer.render()
    }

    function sync() {
      if (disposed) return
      if (reduced) still()
      else if (inView && !document.hidden) play()
      else pause()
    }

    const resizeObserver = new ResizeObserver(() => {
      renderer.resize(el.clientWidth, el.clientHeight)
      // Resizing clears the canvas; redraw it when no loop will.
      if (!raf) renderer.render()
    })
    const intersection = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1]?.isIntersecting ?? inView
      sync()
    }, { rootMargin: '120px 0px' })
    const onVisibility = () => sync()
    const onMotionChange = () => {
      reduced = media.matches
      sync()
    }

    renderer.resize(el.clientWidth, el.clientHeight)
    resizeObserver.observe(el)
    intersection.observe(el)
    document.addEventListener('visibilitychange', onVisibility)
    media.addEventListener('change', onMotionChange)
    sync()

    function apply(next: ParticleConfig) {
      renderer.applyConfig(next)
      animation.setStyle(next.style, next.sequence)
      if (next.interactive && !interaction) interaction = useParticleInteraction(el, interactionConfig)
      else if (!next.interactive && interaction) {
        interaction.dispose()
        interaction = null
      }
      if (state.value === 'static') still()
    }

    function dispose(contextLost = false) {
      if (disposed) return
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      resizeObserver.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      media.removeEventListener('change', onMotionChange)
      interaction?.dispose()
      idleTasks.forEach(cancel => cancel())
      idleTasks.clear()
      shapes.clear()
      renderer.dispose(contextLost)
    }

    return { apply, dispose }
  }

  // Start once the stage element exists. Not onMounted: Nuxt renders a `.client.vue` component's
  // template one tick after it mounts, so the element can still be missing then.
  watch(stage, (el) => {
    stop()
    if (el) void start()
  }, { flush: 'post' })
  onBeforeUnmount(stop)

  // A new count needs new buffers; everything else applies to the running scene.
  watch([() => config.value.particleCount, () => config.value.responsive], () => {
    stop()
    void start()
  })
  watch(config, next => session?.apply(next))

  return { state }
}
