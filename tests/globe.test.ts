// The parts of the particle globe that run without a browser: the land bitmap, the particle data,
// the particle count per device, the frame-rate floor and the drag controller.
import { describe, expect, it } from 'vitest'
import { LAND_MASK } from '../app/utils/globe/landMask'
import { decodeLandMask, isCoast, isLand, maskCell } from '../app/utils/globe/land'
import { generateGlobe, toDirection, toLatLon } from '../app/utils/globe/geometry'
import { globeCountFor } from '../app/composables/globe/useGlobeScene'
import { useGlobeControls } from '../app/composables/globe/useGlobeControls'
import { useParticlePerformance } from '../app/composables/particles/useParticlePerformance'
import { globeControls, globeDensity, globeMix, globePerformance, globeSeed } from '../app/config/globe.config'
import { GlobeKind } from '../app/types/globe.types'

const mask = decodeLandMask(LAND_MASK)

describe('land bitmap', () => {
  it('decodes to the full grid, with about a third of the cells on land', () => {
    expect(mask.bits).toHaveLength(LAND_MASK.width * LAND_MASK.height)
    const land = mask.bits.reduce((n, b) => n + b, 0) / mask.bits.length
    // Equirectangular cells near the poles are small, so Antarctica counts extra (29% of the area is land).
    expect(land).toBeGreaterThan(0.29)
    expect(land).toBeLessThan(0.36)
  })

  it.each([
    ['the Sahara', 23, 13],
    ['Phnom Penh', 11.55, 104.92],
    ['Greenland', 72, -40],
    ['Antarctica near the pole', -88, 0],
    ['Chukotka, east of 180°', 66, -172],
    ['Brazil', -10, -55],
    ['Australia', -25, 134],
  ])('has land in %s', (_, lat, lon) => {
    expect(isLand(mask, lat, lon)).toBe(true)
  })

  it.each([
    ['the Pacific', 0, -150],
    ['the Atlantic', 30, -40],
    ['the Indian Ocean', -20, 75],
    ['the Arctic Ocean', 88, 0],
    ['the Caspian Sea (a hole in Eurasia)', 42, 51],
    ['the Mediterranean', 35, 18],
  ])('has water in %s', (_, lat, lon) => {
    expect(isLand(mask, lat, lon)).toBe(false)
  })

  it('finds coasts, and wraps around the antimeridian', () => {
    const [x, y] = maskCell(mask, 23, 13)
    expect(isCoast(mask, x, y)).toBe(false)
    expect(maskCell(mask, 0, 180)[0]).toBe(0)
    expect(maskCell(mask, 0, -180)[0]).toBe(0)
    expect(maskCell(mask, 0, 179.99)[0]).toBe(mask.width - 1)
  })

  it('rejects data that does not add up', () => {
    expect(() => decodeLandMask({ ...LAND_MASK, data: LAND_MASK.data.slice(0, 400) })).toThrow()
    expect(() => decodeLandMask({ ...LAND_MASK, width: LAND_MASK.width - 1 })).toThrow()
  })

  it('converts between latitude/longitude and directions', () => {
    const [lat, lon] = toLatLon(toDirection(11.55, 104.92))
    expect(lat).toBeCloseTo(11.55, 6)
    expect(lon).toBeCloseTo(104.92, 6)
    expect(toDirection(0, 0)).toEqual([0, 0, 1])
  })
})

describe('globe particles', () => {
  const count = 20000
  const data = generateGlobe(count, globeSeed, mask, globeMix)
  const kinds = Array.from({ length: count }, (_, i) => data.seeds[i * 4 + 3]!)
  const latLon = (i: number) => {
    const p = [data.positions[i * 3]!, data.positions[i * 3 + 1]!, data.positions[i * 3 + 2]!] as [number, number, number]
    const r = Math.hypot(...p)
    return { r, ll: toLatLon([p[0] / r, p[1] / r, p[2] / r]) }
  }

  it('mixes the kinds in the configured shares', () => {
    const { ocean, land, coast, drifter, haze } = data.counts
    expect(ocean + land + coast + drifter + haze).toBe(count)
    expect(ocean / count).toBeCloseTo(globeMix.ocean, 1)
    expect(drifter / count).toBeCloseTo(globeMix.drifter, 1)
    expect(haze / count).toBeCloseTo(globeMix.haze, 1)
    expect(coast).toBeGreaterThan(count * 0.05)
  })

  it('puts land on land and ocean on water, on the surface', () => {
    for (let i = 0; i < count; i++) {
      const kind = kinds[i]
      if (kind !== GlobeKind.land && kind !== GlobeKind.coast && kind !== GlobeKind.ocean) continue
      const { r, ll } = latLon(i)
      expect(Math.abs(r - 1)).toBeLessThan(0.005)
      expect(isLand(mask, ll[0], ll[1])).toBe(kind !== GlobeKind.ocean)
    }
  })

  it('keeps drifters and haze just above the surface', () => {
    for (let i = 0; i < count; i++) {
      if (kinds[i] !== GlobeKind.drifter && kinds[i] !== GlobeKind.haze) continue
      const { r } = latLon(i)
      expect(r).toBeGreaterThan(1.005)
      expect(r).toBeLessThan(1.26)
    }
  })

  it('keeps every seed in range and every axis a unit vector', () => {
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        expect(data.seeds[i * 4 + k]).toBeGreaterThanOrEqual(0)
        expect(data.seeds[i * 4 + k]).toBeLessThanOrEqual(1)
      }
      expect(Math.hypot(data.axes[i * 3]!, data.axes[i * 3 + 1]!, data.axes[i * 3 + 2]!)).toBeCloseTo(1, 4)
    }
  })

  it('covers every continent within the first few particles (fewer drawn never leaves a gap)', () => {
    const regions = { americas: false, africa: false, asia: false, australia: false, europe: false }
    for (let i = 0; i < 2000; i++) {
      if (kinds[i] !== GlobeKind.land && kinds[i] !== GlobeKind.coast) continue
      const [lat, lon] = latLon(i).ll
      if (lon > -125 && lon < -35 && lat > -50 && lat < 60) regions.americas = true
      if (lon > -15 && lon < 50 && lat > -35 && lat < 30) regions.africa = true
      if (lon > 70 && lon < 140 && lat > 10 && lat < 60) regions.asia = true
      if (lon > 113 && lon < 154 && lat > -40 && lat < -11) regions.australia = true
      if (lon > -10 && lon < 40 && lat > 36 && lat < 70) regions.europe = true
    }
    expect(regions).toEqual({ americas: true, africa: true, asia: true, australia: true, europe: true })
  })

  it('is the same for the same seed', () => {
    const again = generateGlobe(2000, globeSeed, mask, globeMix)
    const first = generateGlobe(2000, globeSeed, mask, globeMix)
    expect(again.positions).toEqual(first.positions)
    expect(again.seeds).toEqual(first.seeds)
  })
})

describe('globe density', () => {
  it('gives each device class 15,000 to 80,000 particles', () => {
    expect(globeCountFor(48000, 'standard')).toBe(48000)
    expect(globeCountFor(48000, 'high')).toBe(80000)
    expect(globeCountFor(48000, 'mobile')).toBe(20000)
    expect(globeCountFor(48000, 'low')).toBe(globeDensity.min)
    expect(globeCountFor(200000, 'high')).toBe(globeDensity.max)
    expect(globeCountFor(1000, 'standard')).toBe(globeDensity.min)
  })

  it('never lowers the count under 15,000 while frames are slow, then lowers the pixel ratio', () => {
    const changes: [number, number][] = []
    const governor = useParticlePerformance({ capacity: 48000, settings: globePerformance, onChange: (n, s) => changes.push([n, s]) })
    for (let t = 0; t < 60; t += 1 / 20) governor.sample(1 / 20)
    expect(changes.map(c => c[0])).toEqual([34560, 24883, 17916, 15000, 15000])
    expect(changes.at(-1)).toEqual([15000, globePerformance.lowPixelScale])
  })
})

describe('globe controls', () => {
  /** Just enough of an element for the controller: events, pointer capture, a box. */
  class FakeElement extends EventTarget {
    dataset: Record<string, string> = {}
    captured = new Set<number>()
    setPointerCapture(id: number) { this.captured.add(id) }
    releasePointerCapture(id: number) { this.captured.delete(id) }
    hasPointerCapture(id: number) { return this.captured.has(id) }
    getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 400, right: 400, bottom: 400 } }
  }
  const pointer = (el: FakeElement, type: string, x: number, y: number, time: number, extra: Record<string, unknown> = {}) => {
    const event = new Event(type)
    for (const [key, value] of Object.entries({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, timeStamp: time, ...extra })) {
      Object.defineProperty(event, key, { value })
    }
    el.dispatchEvent(event)
  }
  const setup = (draggable = true) => {
    const el = new FakeElement()
    const calls: string[] = []
    const controls = useGlobeControls(el as unknown as HTMLElement, {
      draggable: () => draggable,
      following: () => true,
      radiusPx: () => 100,
      onGrab: () => calls.push('grab'),
      onRelease: () => calls.push('release'),
    })
    return { el, controls, calls }
  }

  it('turns the globe so the surface follows the pointer', () => {
    const { el, controls, calls } = setup()
    pointer(el, 'pointerdown', 100, 200, 0)
    expect(controls.dragging).toBe(true)
    expect('dragging' in el.dataset).toBe(true)
    pointer(el, 'pointermove', 150, 220, 16)
    const frame = controls.update(1 / 60)
    expect(frame.yaw).toBeCloseTo(0.5 * globeControls.dragSpeed, 6) // 50 px over a 100 px radius
    expect(frame.pitch).toBeCloseTo(0.2, 6)
    expect(controls.update(1 / 60).yaw).toBe(0) // turn is per frame, not cumulative
    expect(calls).toEqual(['grab'])
  })

  it('keeps spinning after a flick, slowing down, and not after a pause before release', () => {
    const { el, controls, calls } = setup()
    pointer(el, 'pointerdown', 100, 200, 0)
    for (let i = 1; i <= 5; i++) pointer(el, 'pointermove', 100 + i * 10, 200, i * 16)
    controls.update(1 / 60)
    pointer(el, 'pointerup', 150, 200, 90)
    expect(calls).toEqual(['grab', 'release'])
    expect(controls.spinning).toBe(true)
    const first = controls.update(1 / 60).yaw
    expect(first).toBeGreaterThan(0)
    for (let i = 0; i < 30; i++) controls.update(1 / 60)
    expect(controls.update(1 / 60).yaw).toBeLessThan(first)
    for (let i = 0; i < 600; i++) controls.update(1 / 60)
    expect(controls.spinning).toBe(false)

    pointer(el, 'pointerdown', 100, 200, 1000)
    pointer(el, 'pointermove', 140, 200, 1016)
    pointer(el, 'pointerup', 140, 200, 1400) // rested 384 ms
    controls.update(1 / 60)
    expect(controls.spinning).toBe(false)
  })

  it('limits the lean and lets the caller ease it back', () => {
    const { el, controls } = setup()
    pointer(el, 'pointerdown', 100, 0, 0)
    pointer(el, 'pointermove', 100, 400, 500)
    expect(controls.update(1 / 60).pitch).toBe(globeControls.maxPitch)
    pointer(el, 'pointerup', 100, 400, 1000)
    controls.scalePitch(0)
    expect(controls.update(1 / 60).pitch).toBe(0)
  })

  it('leans toward a hovering mouse, but not a finger', () => {
    const { el, controls } = setup()
    pointer(el, 'pointermove', 400, 200, 0)
    for (let i = 0; i < 120; i++) controls.update(1 / 60)
    expect(controls.update(1 / 60).followYaw).toBeCloseTo(globeControls.followYaw, 2)
    pointer(el, 'pointerleave', 400, 200, 10)
    for (let i = 0; i < 240; i++) controls.update(1 / 60)
    expect(Math.abs(controls.update(1 / 60).followYaw)).toBeLessThan(0.001)

    const touch = setup()
    pointer(touch.el, 'pointermove', 400, 200, 0, { pointerType: 'touch' })
    for (let i = 0; i < 120; i++) touch.controls.update(1 / 60)
    expect(touch.controls.update(1 / 60).followYaw).toBe(0)
  })

  it('ignores drags when not draggable, other buttons, and everything after dispose', () => {
    const off = setup(false)
    pointer(off.el, 'pointerdown', 100, 200, 0)
    expect(off.controls.dragging).toBe(false)

    const { el, controls } = setup()
    pointer(el, 'pointerdown', 100, 200, 0, { button: 2 })
    expect(controls.dragging).toBe(false)
    controls.dispose()
    pointer(el, 'pointerdown', 100, 200, 0)
    expect(controls.dragging).toBe(false)
  })
})
