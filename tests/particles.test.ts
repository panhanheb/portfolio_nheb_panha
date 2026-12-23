// The parts of the hero particle background that run without a browser: shape geometry, noise,
// the animation controller, device tiers and the frame-rate check.
import { describe, expect, it } from 'vitest'
import { SHAPE_STYLES, generateParticleSeeds, generateShape } from '../app/utils/particles/geometry'
import { createNoise3D } from '../app/utils/particles/noise'
import { createRandom, damp, easeInOutCubic } from '../app/utils/particles/math'
import { firstShape, useParticleAnimation } from '../app/composables/particles/useParticleAnimation'
import { detectDeviceTier, particleCountFor, useParticlePerformance } from '../app/composables/particles/useParticlePerformance'
import { morphTiming, performanceConfig, styleMotion } from '../app/config/particle.config'
import type { DeviceEnv, ShapeStyle } from '../app/types/particle.types'

describe('particle geometry', () => {
  it('builds every shape with finite positions inside the scene', () => {
    expect(SHAPE_STYLES).toHaveLength(9)
    for (const style of SHAPE_STYLES) {
      const positions = generateShape(style, 4000, 7)
      expect(positions).toHaveLength(12000)
      let max = 0
      for (const value of positions) {
        expect(Number.isFinite(value)).toBe(true)
        max = Math.max(max, Math.abs(value))
      }
      expect(max, style).toBeLessThan(9)
      expect(max, style).toBeGreaterThan(0.5)
    }
  })

  it('is repeatable for a seed, and differs between shapes and seeds', () => {
    expect(generateShape('nebula', 500, 3)).toEqual(generateShape('nebula', 500, 3))
    expect(generateShape('nebula', 500, 3)).not.toEqual(generateShape('nebula', 500, 4))
    expect(generateShape('sphere', 500, 3)).not.toEqual(generateShape('wave', 500, 3))
  })

  it('spreads the first particles over the whole shape, so fewer can be drawn', () => {
    // The first 10% of a sphere should still be centered on the origin, not one cap of it.
    const positions = generateShape('sphere', 20000, 1)
    const n = 2000
    const mean = [0, 0, 0]
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) mean[a]! += positions[i * 3 + a]! / n
    for (const m of mean) expect(Math.abs(m)).toBeLessThan(0.1)
  })

  it('gives each particle variations in [0, 1) and a unit direction', () => {
    const { seeds, directions } = generateParticleSeeds(1000, 5)
    expect(seeds).toHaveLength(4000)
    expect(directions).toHaveLength(3000)
    for (const value of seeds) expect(value >= 0 && value < 1).toBe(true)
    for (let i = 0; i < 1000; i++) {
      const length = Math.hypot(directions[i * 3]!, directions[i * 3 + 1]!, directions[i * 3 + 2]!)
      expect(length).toBeCloseTo(1, 5)
    }
  })
})

describe('particle math and noise', () => {
  it('keeps simplex noise within about [-1, 1] and smooth', () => {
    const noise = createNoise3D(createRandom(9))
    const random = createRandom(2)
    for (let i = 0; i < 2000; i++) {
      const x = random() * 20
      const y = random() * 20
      const z = random() * 20
      const value = noise(x, y, z)
      expect(Math.abs(value)).toBeLessThanOrEqual(1.05)
      expect(Math.abs(noise(x + 0.001, y, z) - value)).toBeLessThan(0.05)
    }
  })

  it('damps the same amount per second at any frame rate', () => {
    let fast = 0
    for (let i = 0; i < 120; i++) fast = damp(fast, 1, 3, 1 / 120)
    let slow = 0
    for (let i = 0; i < 30; i++) slow = damp(slow, 1, 3, 1 / 30)
    expect(fast).toBeCloseTo(slow, 6)
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
  })
})

describe('particle animation controller', () => {
  const make = (style: Parameters<typeof firstShape>[0], sequence: ShapeStyle[] = ['sphere', 'wave', 'vortex']) => {
    const uploads: [0 | 1, ShapeStyle][] = []
    const prepared: ShapeStyle[] = []
    const animation = useParticleAnimation({
      style,
      sequence,
      timing: morphTiming,
      motion: styleMotion,
      prepare: s => prepared.push(s),
      upload: (slot, s) => uploads.push([slot, s]),
    })
    return { animation, uploads, prepared }
  }
  const run = (animation: ReturnType<typeof useParticleAnimation>, seconds: number, step = 1 / 60) => {
    let frame = animation.update(0)
    for (let t = 0; t < seconds; t += step) frame = animation.update(step)
    return frame
  }

  it('gathers the particles during the opening, then rests on the first shape', () => {
    const { animation } = make('sphere')
    const start = animation.update(0)
    expect(start.intro).toBe(0)
    expect(start.scatter).toBeCloseTo(morphTiming.introScatter)
    const formed = run(animation, morphTiming.intro + 0.1)
    expect(formed.intro).toBe(1)
    expect(formed.scatter).toBe(0)
    expect(formed.morph).toBe(0)
    expect(animation.current).toBe('sphere')
  })

  it('cycles through the morph sequence, using the free buffer slot each time', () => {
    const { animation, uploads, prepared } = make('morph')
    animation.settle()
    run(animation, morphTiming.hold + 0.05)
    expect(prepared).toEqual(['wave'])
    expect(uploads).toEqual([[1, 'wave']])
    // Halfway through the transition the shapes blend and the particles are spread out.
    const middle = run(animation, morphTiming.transition / 2)
    expect(middle.morph).toBeGreaterThan(0.3)
    expect(middle.morph).toBeLessThan(0.7)
    expect(middle.scatter).toBeGreaterThan(morphTiming.scatter * 0.9)
    const done = run(animation, morphTiming.transition / 2 + 0.1)
    expect(animation.current).toBe('wave')
    expect(done.morph).toBe(1)
    expect(done.scatter).toBe(0)
    expect(done.motion).toEqual(styleMotion.wave)
    run(animation, morphTiming.hold + morphTiming.transition + 0.2)
    expect(uploads).toEqual([[1, 'wave'], [0, 'vortex']])
    expect(animation.current).toBe('vortex')
  })

  it('queues a style change made during a transition', () => {
    const { animation, uploads } = make('sphere')
    animation.settle()
    animation.setStyle('galaxy')
    run(animation, 1)
    animation.setStyle('ribbon')
    expect(animation.transitioning).toBe(true)
    run(animation, morphTiming.transition * 2 + 0.5)
    expect(uploads).toEqual([[1, 'galaxy'], [0, 'ribbon']])
    expect(animation.current).toBe('ribbon')
  })

  it('starts morph on the first shape of its sequence', () => {
    expect(firstShape('morph', ['nebula', 'sphere'])).toBe('nebula')
    expect(firstShape('morph', [])).toBe('sphere')
    expect(firstShape('fluid', ['nebula'])).toBe('fluid')
  })
})

describe('particle performance', () => {
  const desktop: DeviceEnv = { width: 1920, cores: 12, memory: 8, coarsePointer: false, saveData: false, gpu: 'ANGLE (NVIDIA GeForce RTX 3060)' }

  it('sorts devices into tiers', () => {
    expect(detectDeviceTier(desktop)).toBe('high')
    expect(detectDeviceTier({ ...desktop, width: 1536, cores: 8 })).toBe('standard')
    expect(detectDeviceTier({ ...desktop, width: 1366 })).toBe('laptop')
    expect(detectDeviceTier({ ...desktop, coarsePointer: true, width: 1024 })).toBe('tablet')
    expect(detectDeviceTier({ ...desktop, coarsePointer: true, width: 390, cores: 6, memory: undefined })).toBe('mobile')
    expect(detectDeviceTier({ ...desktop, coarsePointer: true, width: 390, memory: 2 })).toBe('low')
    expect(detectDeviceTier({ ...desktop, gpu: 'Google SwiftShader' })).toBe('low')
    expect(detectDeviceTier({ ...desktop, saveData: true })).toBe('low')
  })

  it('scales the desktop count per tier', () => {
    expect(particleCountFor(12000, 'high')).toBe(20000)
    expect(particleCountFor(12000, 'standard')).toBe(12000)
    expect(particleCountFor(12000, 'laptop')).toBe(8000)
    expect(particleCountFor(12000, 'tablet')).toBe(6000)
    expect(particleCountFor(12000, 'mobile')).toBe(4000)
    expect(particleCountFor(12000, 'low')).toBe(1500)
  })

  it('draws fewer particles while frames are slow, and ignores pauses', () => {
    const changes: [number, number][] = []
    const governor = useParticlePerformance({ capacity: 10000, onChange: (count, scale) => changes.push([count, scale]) })
    // A paused tab hands over one huge frame; it must not count as slow.
    governor.sample(5)
    for (let t = 0; t < performanceConfig.warmup + performanceConfig.sampleWindow + 0.1; t += 1 / 60) governor.sample(1 / 60)
    expect(changes).toEqual([])
    expect(governor.fps).toBeGreaterThan(58)
    // 25 fps: one step down per check, after the warm-up.
    for (let t = 0; t < (performanceConfig.warmup + performanceConfig.sampleWindow) * 2 + 0.2; t += 1 / 25) governor.sample(1 / 25)
    expect(changes).toEqual([[7200, 1], [5184, 1]])
  })

  it('stops at the floor, then lowers the pixel ratio once', () => {
    const changes: [number, number][] = []
    const governor = useParticlePerformance({ capacity: 1300, onChange: (count, scale) => changes.push([count, scale]) })
    for (let t = 0; t < 30; t += 1 / 20) governor.sample(1 / 20)
    expect(changes).toEqual([[performanceConfig.minParticles, 1], [performanceConfig.minParticles, performanceConfig.lowPixelScale]])
  })
})
