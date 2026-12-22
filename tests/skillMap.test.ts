import { describe, expect, it } from 'vitest'
import { CIRCUIT_CORNER, circuitWire, entryPoint, leftCount, roundedPath, sideWires } from '#shared/skillMap'
import type { MapHub, MapPoint } from '#shared/skillMap'

// Roughly the wide layout: you in the middle of a 1088px row, cards 368px wide on each side.
const hub: MapHub = { x: 544, y: 200, r: 66 }
const leftEdge = 368
const rightEdge = 720
const ports = (x: number, ys: number[]): MapPoint[] => ys.map(y => ({ x, y }))

/** The numbers of an SVG path, as [x, y] pairs. */
const pairs = (d: string) => {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  return Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i]!, n[2 * i + 1]!] as const)
}

describe('leftCount', () => {
  it('puts the first half, rounded up, on the left', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(leftCount)).toEqual([0, 1, 1, 2, 2, 3, 3, 4])
    expect(leftCount(-2)).toBe(0)
  })
})

describe('entryPoint', () => {
  it('sits on your ring, on the side of its column', () => {
    for (const count of [1, 2, 3, 5, 8]) {
      for (let k = 0; k < count; k++) {
        const l = entryPoint(hub, 'left', k, count)
        const r = entryPoint(hub, 'right', k, count)
        expect(Math.hypot(l.x - hub.x, l.y - hub.y)).toBeCloseTo(hub.r, 0)
        expect(Math.hypot(r.x - hub.x, r.y - hub.y)).toBeCloseTo(hub.r, 0)
        expect(l.x).toBeLessThan(hub.x)
        expect(r.x).toBeGreaterThan(hub.x)
      }
    }
  })

  it('meets a lone card at 9 or 3 o\'clock', () => {
    expect(entryPoint(hub, 'left', 0, 1)).toEqual({ x: hub.x - hub.r, y: hub.y })
    expect(entryPoint(hub, 'right', 0, 1)).toEqual({ x: hub.x + hub.r, y: hub.y })
  })

  it('fans out top to bottom, never more than 50 degrees off the side', () => {
    for (const count of [2, 3, 6, 10]) {
      const ys = Array.from({ length: count }, (_, k) => entryPoint(hub, 'left', k, count).y)
      for (let k = 1; k < count; k++) expect(ys[k]!).toBeGreaterThan(ys[k - 1]!)
      expect(hub.y - ys[0]!).toBeLessThanOrEqual(hub.r * Math.sin((50 * Math.PI) / 180) + 0.1)
    }
  })
})

describe('roundedPath', () => {
  it('runs from the first point to the last, rounding each corner', () => {
    const d = roundedPath([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }])
    expect(d).toBe(`M 0 0 L ${100 - CIRCUIT_CORNER} 0 Q 100 0 100 ${CIRCUIT_CORNER} L 100 100`)
  })

  it('shrinks the corners to fit a short run', () => {
    const d = roundedPath([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 6 }, { x: 100, y: 6 }])
    expect(d).toBe('M 0 0 L 47 0 Q 50 0 50 3 L 50 3 Q 50 6 53 6 L 100 6')
  })

  it('ignores repeated points and points in the middle of a straight run', () => {
    expect(roundedPath([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 40, y: 0 }, { x: 90, y: 0 }])).toBe('M 0 0 L 90 0')
    expect(roundedPath([{ x: 5, y: 5 }])).toBe('')
  })
})

describe('circuitWire', () => {
  it('runs straight across when the card is level with its entry point', () => {
    const w = circuitWire({ x: 478, y: 200 }, { x: leftEdge, y: 200 }, 430)
    expect(w.path).toBe('M 478 200 L 368 200')
    expect(w.bendX).toBeNull()
  })

  it('leaves your ring sideways, turns at bendX and ends on the port', () => {
    const entry = { x: 482.8, y: 175.3 }
    const port = { x: leftEdge, y: 80 }
    const w = circuitWire(entry, port, 430)
    const pts = pairs(w.path)
    expect(pts[0]).toEqual([entry.x, entry.y])
    expect(pts[1]![1]).toBe(entry.y) // first run is level
    expect(pts[pts.length - 1]).toEqual([port.x, port.y])
    expect(w.path.match(/Q/g)).toHaveLength(2)
    expect(w.bendX).toBe(430)
  })

  it('gives sparks more time on longer wires, within limits', () => {
    const short = circuitWire({ x: 478, y: 200 }, { x: 460, y: 200 }, 470)
    const mid = circuitWire({ x: 478, y: 200 }, { x: 260, y: 120 }, 400)
    const long = circuitWire({ x: 478, y: 200 }, { x: 0, y: 900 }, 300)
    expect(short.dur).toBe(1.2)
    expect(mid.dur).toBeGreaterThan(short.dur)
    expect(long.dur).toBe(2.8)
  })
})

describe('sideWires', () => {
  const left = ports(leftEdge, [70, 200, 330])

  it('turns every wire between the cards and your ring', () => {
    for (const w of sideWires(hub, 'left', left)) {
      if (w.bendX === null) continue
      expect(w.bendX).toBeGreaterThan(leftEdge)
      expect(w.bendX).toBeLessThan(hub.x - hub.r)
    }
  })

  it('turns wires that climb or drop further nearer the cards, so they nest', () => {
    const [top, middle, bottom] = sideWires(hub, 'left', ports(leftEdge, [40, 190, 360]))
    expect(top!.bendX!).toBeLessThan(middle!.bendX!)
    expect(bottom!.bendX!).toBeLessThan(middle!.bendX!)
    expect(top!.bendX).not.toBe(bottom!.bendX)
  })

  it('mirrors the right column onto the left', () => {
    const l = sideWires(hub, 'left', left)
    const r = sideWires(hub, 'right', ports(rightEdge, [70, 200, 330]))
    l.forEach((w, k) => {
      const m = r[k]!
      expect(m.entry.x - hub.x).toBeCloseTo(hub.x - w.entry.x, 0)
      expect(m.entry.y).toBeCloseTo(w.entry.y, 1)
      if (w.bendX === null) expect(m.bendX).toBeNull()
      else expect(m.bendX! - hub.x).toBeCloseTo(hub.x - w.bendX, 0)
      expect(m.dur).toBe(w.dur)
    })
  })

  it('handles an empty column and a single card', () => {
    expect(sideWires(hub, 'right', [])).toEqual([])
    const [only] = sideWires(hub, 'right', ports(rightEdge, [200]))
    expect(only!.bendX).toBeNull()
    expect(only!.path).toBe(`M ${hub.x + hub.r} ${hub.y} L ${rightEdge} 200`)
  })
})
