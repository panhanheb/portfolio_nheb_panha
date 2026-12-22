/*
 * Wiring of the "me -> skills" map in the Skills section (app/components/SkillMap.vue).
 * On wide screens the skill groups sit in two columns with you in the middle, drawn like a
 * circuit: each wire leaves the ring around your photo, runs out sideways, turns once to reach
 * the height of its card and plugs into a port on the card's inner edge. Corners are rounded.
 * The component measures your photo and the cards in pixels and passes those numbers in here,
 * so the wires fit whatever size the cards end up.
 */

export interface MapPoint {
  x: number
  y: number
}

/** Your photo: its centre, and the radius of the ring the wires plug into. */
export interface MapHub extends MapPoint {
  r: number
}

export type MapSide = 'left' | 'right'

export interface CircuitWire {
  /** SVG path from your ring to the card's port. */
  path: string
  /** Where the wire meets your ring. */
  entry: MapPoint
  /** Where the wire meets the card. */
  port: MapPoint
  /** x of the wire's vertical run, or null when it runs straight across. */
  bendX: number | null
  /** Seconds a spark takes along the wire. */
  dur: number
}

/** Radius of the rounded corners, in px. */
export const CIRCUIT_CORNER = 14
/** Degrees between neighbouring wires where they meet your ring. */
const ENTRY_STEP = 22
/** The highest and lowest wires meet your ring at most this many degrees off the side. */
const ENTRY_MAX = 50
/** Gap between neighbouring wires' vertical runs, in px. */
const BEND_GAP = 12
/** Sparks travel at this many px per second, within these limits. */
const SPEED = 150
const DUR = { min: 1.2, max: 2.8 } as const

const round = (n: number) => Math.round(n * 10) / 10
const dist = (a: MapPoint, b: MapPoint) => Math.hypot(b.x - a.x, b.y - a.y)
const toward = (from: MapPoint, to: MapPoint, by: number): MapPoint => {
  const d = dist(from, to) || 1
  return { x: from.x + ((to.x - from.x) * by) / d, y: from.y + ((to.y - from.y) * by) / d }
}
const xy = (p: MapPoint) => `${round(p.x)} ${round(p.y)}`

/** Groups in the left column: the first half, rounded up. The rest go in the right column. */
export const leftCount = (count: number) => Math.ceil(Math.max(0, Math.floor(count)) / 2)

/**
 * Where wire `k` of `count` on one side meets your ring. The wires fan out evenly around
 * 9 o'clock (left) or 3 o'clock (right), the top card's wire highest.
 */
export const entryPoint = (hub: MapHub, side: MapSide, k: number, count: number): MapPoint => {
  const half = count > 1 ? Math.min(ENTRY_MAX, (ENTRY_STEP * (count - 1)) / 2) : 0
  const t = count > 1 ? k / (count - 1) : 0.5
  // Positive lifts the point above the side (y grows downwards).
  const lift = half * (1 - 2 * t)
  const deg = side === 'left' ? 180 + lift : -lift
  const rad = (deg * Math.PI) / 180
  return { x: round(hub.x + hub.r * Math.cos(rad)), y: round(hub.y + hub.r * Math.sin(rad)) }
}

/** An SVG path through `points`, each corner rounded (smaller where a run is too short). */
export const roundedPath = (points: MapPoint[], radius = CIRCUIT_CORNER): string => {
  // Drop repeated points and points in the middle of a straight run: they are not corners.
  const pts: MapPoint[] = []
  for (const p of points) {
    const last = pts[pts.length - 1]
    if (last && dist(last, p) < 0.5) continue
    const before = pts[pts.length - 2]
    if (before && last && Math.abs((last.x - before.x) * (p.y - last.y) - (last.y - before.y) * (p.x - last.x)) < 0.5) pts.pop()
    pts.push(p)
  }
  if (pts.length < 2) return ''
  let d = `M ${xy(pts[0]!)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1]!
    const corner = pts[i]!
    const next = pts[i + 1]!
    const r = Math.min(radius, dist(prev, corner) / 2, dist(corner, next) / 2)
    d += ` L ${xy(toward(corner, prev, r))} Q ${xy(corner)} ${xy(toward(corner, next, r))}`
  }
  return `${d} L ${xy(pts[pts.length - 1]!)}`
}

/**
 * One wire from your ring to a card: out sideways from `entry` to `bendX`, along to the card's
 * height, then across to its `port`. Straight across when the two are level.
 */
export const circuitWire = (entry: MapPoint, port: MapPoint, bendX: number): CircuitWire => {
  const level = Math.abs(port.y - entry.y) < 1
  const points = level ? [entry, port] : [entry, { x: bendX, y: entry.y }, { x: bendX, y: port.y }, port]
  let length = 0
  for (let i = 1; i < points.length; i++) length += dist(points[i - 1]!, points[i]!)
  const dur = Math.min(DUR.max, Math.max(DUR.min, length / SPEED))
  return {
    path: roundedPath(points),
    entry,
    port,
    bendX: level ? null : round(bendX),
    dur: Math.round(dur * 100) / 100,
  }
}

/**
 * The wires of one column. `ports` are the midpoints of the cards' inner edges, top to bottom.
 * Each wire turns halfway between the cards and your ring; a wire that climbs or drops further
 * turns nearer the cards, so the wires nest inside each other instead of crossing.
 */
export const sideWires = (hub: MapHub, side: MapSide, ports: MapPoint[]): CircuitWire[] => {
  const count = ports.length
  if (!count) return []
  const entries = ports.map((_, k) => entryPoint(hub, side, k, count))
  // +1: from the cards towards you.
  const inward = side === 'left' ? 1 : -1
  const cardEdge = side === 'left' ? Math.max(...ports.map(p => p.x)) : Math.min(...ports.map(p => p.x))
  const ringEdge = hub.x - inward * hub.r
  const room = Math.abs(ringEdge - cardEdge)
  const gap = Math.min(BEND_GAP, room / (count + 1))
  const nearCards = (cardEdge + ringEdge) / 2 - (inward * gap * (count - 1)) / 2
  const climb = (k: number) => Math.abs(ports[k]!.y - entries[k]!.y)
  const order = ports.map((_, k) => k).sort((a, b) => climb(b) - climb(a) || a - b)
  const bend: number[] = []
  order.forEach((k, rank) => {
    bend[k] = nearCards + inward * gap * rank
  })
  return ports.map((port, k) => circuitWire(entries[k]!, port, bend[k]!))
}
