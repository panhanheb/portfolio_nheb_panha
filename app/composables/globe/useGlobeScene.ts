// Scene composable for the particle globe: checks WebGL, loads three.js, GSAP and the land data on
// demand, runs the frame loop and stops it whenever the globe can't be seen, and frees everything
// on unmount. Call it from a component's setup with the element to draw into and the config.
//
// GSAP runs the transitions (the opening, and easing the turn back in after a drag); the frame
// loop reads the values it animates. The continuous motion is periodic, so it never jumps.
import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { gsap as Gsap } from 'gsap'
import type { GlobeConfig, GlobeFrame, GlobeState } from '../../types/globe.types'
import type { DeviceTier } from '../../types/particle.types'
import { globeDensity, globePerformance, globeTierFactor, globeTiming } from '../../config/globe.config'
import { clamp } from '../../utils/particles/math'
import type * as GlobeModule from '../../utils/globe/renderer'
import { detectDeviceTier, probeWebGL, readDeviceEnv, useParticlePerformance } from '../particles/useParticlePerformance'
import { useGlobeControls } from './useGlobeControls'

const DEG = Math.PI / 180
/** Motion time of the still frame shown with reduced motion. */
const STILL_TIME = 6

/** The particle count for a device class, kept between 15,000 and 80,000. */
export function globeCountFor(baseCount: number, tier: DeviceTier): number {
  return clamp(Math.round(baseCount * globeTierFactor[tier]), globeDensity.min, globeDensity.max)
}

interface Session {
  apply: (config: GlobeConfig) => void
  dispose: (contextLost?: boolean) => void
}

export function useGlobeScene(stage: Ref<HTMLElement | null>, config: Ref<GlobeConfig>) {
  const state = ref<GlobeState>('idle')
  let session: Session | null = null
  // Bumped by every stop(), so a start that is still loading gives up.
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
    let mod: typeof GlobeModule
    let gsap: typeof Gsap
    try {
      const [globe, animation] = await Promise.all([import('../../utils/globe/renderer'), import('gsap')])
      mod = globe
      gsap = animation.gsap
    } catch {
      if (run === generation) state.value = 'fallback'
      return
    }
    if (run !== generation) return
    try {
      session = createSession(el, mod, gsap, probe.gpu)
    } catch (error) {
      console.warn('[globe] could not start:', error)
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

  function createSession(el: HTMLElement, mod: typeof GlobeModule, gsap: typeof Gsap, gpu: string): Session {
    const initial = config.value
    const tier = detectDeviceTier(readDeviceEnv(gpu))
    const capacity = initial.responsive ? globeCountFor(initial.particleCount, tier) : Math.max(1, Math.round(initial.particleCount))
    el.dataset.tier = initial.responsive ? tier : 'fixed'
    el.dataset.particles = String(capacity)

    const renderer = mod.createGlobeRenderer(el, {
      data: mod.buildGlobeData(capacity),
      config: initial,
      onContextLost: () => fail(true),
      onShaderError: () => fail(false),
    })

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = media.matches
    let inView = true
    let disposed = false
    let raf = 0
    let last = 0
    let time = 0
    let yaw = -initial.startLongitude * DEG
    let opened = false

    // What GSAP animates: the opening, and the turn easing back in after a drag.
    const motion = { intro: 0, glow: 0, zoom: globeTiming.introZoom, spin: 1, hold: 1 }
    const tweens = gsap.context(() => {})
    const frame: GlobeFrame = { time: 0, yaw, pitch: 0, followYaw: 0, followPitch: 0, parallaxX: 0, parallaxY: 0, intro: 0, glow: 0, zoom: 1 }

    const controls = useGlobeControls(el, {
      draggable: () => config.value.draggable,
      following: () => config.value.interactive && !reduced,
      radiusPx: () => renderer.radiusPx,
      onGrab: () => {
        // The globe stops under the pointer. A lean that was easing back stays where it got to.
        gsap.killTweensOf(motion, 'spin,hold')
        controls.scalePitch(motion.hold)
        motion.hold = 1
        motion.spin = 0
        if (reduced) loopNow()
      },
      onRelease: () => {
        if (reduced) {
          controls.stopInertia()
          return
        }
        const { resumeDelay: delay, resumeDuration: duration } = globeTiming
        tweens.add(() => {
          gsap.to(motion, { spin: 1, delay, duration, ease: 'sine.inOut' })
          gsap.to(motion, {
            hold: 0,
            delay,
            duration,
            ease: 'power2.inOut',
            onComplete: () => {
              controls.scalePitch(0)
              motion.hold = 1
            },
          })
        })
      },
    })

    const governor = initial.responsive
      ? useParticlePerformance({
          capacity,
          settings: globePerformance,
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

    function open() {
      if (opened) return
      opened = true
      const t = globeTiming
      tweens.add(() => {
        gsap.timeline()
          .to(motion, { intro: 1, duration: t.intro, ease: 'power3.out' }, 0)
          .to(motion, { zoom: 1, duration: t.introZoomDuration, ease: 'expo.out' }, 0)
          .to(motion, { glow: 1, duration: 2.2, ease: 'sine.out' }, 0.6)
          .fromTo(motion, { spin: t.introSpin }, { spin: 1, duration: 3.6, ease: 'power3.out' }, 0)
      })
    }

    /** Skips the opening: the globe formed, the camera in place. */
    function settle() {
      opened = true
      gsap.killTweensOf(motion)
      Object.assign(motion, { intro: 1, glow: 1, zoom: 1, spin: 1, hold: 1 })
    }

    function step(dt: number) {
      const cfg = config.value
      if (!reduced) time += dt * cfg.speed
      const c = controls.update(reduced ? 0 : dt)
      if (!reduced && cfg.autoRotate) yaw += dt * cfg.rotationSpeed * motion.spin
      yaw += c.yaw
      frame.time = reduced ? STILL_TIME : time
      frame.yaw = yaw
      frame.pitch = c.pitch * motion.hold
      frame.followYaw = c.followYaw
      frame.followPitch = c.followPitch
      frame.parallaxX = c.parallaxX
      frame.parallaxY = c.parallaxY
      frame.intro = motion.intro
      frame.glow = motion.glow
      frame.zoom = motion.zoom
      renderer.update(frame)
      renderer.render()
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const raw = last ? (now - last) / 1000 : 0
      last = now
      if (!reduced) governor?.sample(raw)
      // Cap the step, so a long frame moves things a little instead of jumping.
      step(Math.min(raw, 0.05))
      // Reduced motion: the loop only runs while the globe is being dragged.
      if (reduced && !controls.dragging) pause('static')
    }

    function loopNow() {
      if (raf || disposed) return
      last = 0
      raf = requestAnimationFrame(loop)
    }

    function play() {
      open()
      if (!raf) governor?.resume()
      loopNow()
      state.value = 'running'
    }

    function pause(next: GlobeState = 'paused') {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      state.value = next
    }

    /** Reduced motion: one still frame of the formed globe; a drag still turns it. */
    function still() {
      pause('static')
      settle()
      controls.stopInertia()
      step(0)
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
      if (!raf) step(0)
    })
    const intersection = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1]?.isIntersecting ?? inView
      sync()
    }, { rootMargin: '120px 0px' })
    const onVisibility = () => sync()
    const onMotionChange = () => {
      reduced = media.matches
      if (!reduced) motion.spin = 1
      sync()
    }

    renderer.resize(el.clientWidth, el.clientHeight)
    resizeObserver.observe(el)
    intersection.observe(el)
    document.addEventListener('visibilitychange', onVisibility)
    media.addEventListener('change', onMotionChange)
    sync()

    function apply(next: GlobeConfig) {
      renderer.applyConfig(next)
      if (!raf) step(0)
    }

    function dispose(contextLost = false) {
      if (disposed) return
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      tweens.revert()
      resizeObserver.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      media.removeEventListener('change', onMotionChange)
      controls.dispose()
      renderer.dispose(contextLost)
      delete el.dataset.tier
      delete el.dataset.particles
      delete el.dataset.fps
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

  // A new count needs new buffers; everything else applies to the running globe.
  watch([() => config.value.particleCount, () => config.value.responsive], () => {
    stop()
    void start()
  })
  watch(config, next => session?.apply(next))

  return { state }
}
