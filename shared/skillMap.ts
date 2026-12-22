/*
 * Layout of the "me -> skills" map in the Skills section (app/components/SkillMap.vue).
 * You sit in the centre; each skill group sits on an ellipse around you, joined by a curved
 * wire. Coordinates are in a fixed 1000 x 620 box: the SVG uses it as its viewBox and the
 * group cards use the same numbers as percentages, so wires and cards always line up.
 */

export const SKILL_MAP_BOX = { width: 1000, height: 620 } as const

/** Above this many groups the cards would overlap, so the map uses the vertical layout. */
export const SKILL_MAP_MAX_RADIAL = 8

/**
 * What covers each end of a wire, in box units: your photo (plus its ring) in the middle and
 * half a group card at the other end. Sparks only travel the part of the wire in between.
 */
const ME_RADIUS = 70
const CARD_HALF = { width: 110, height: 48 }

export interface SkillMapNode {
  /** Centre of the group's card, in box units. */
  x: number
  y: number
  /** The card's position as CSS percentages of the box. */
  left: string
  top: string
  /** SVG path of the wire from the centre to the card. */
  path: string
  /** Where the visible part of the wire starts and ends, as fractions of its length (0-1). */
  sparkFrom: number
  sparkTo: number
}

export interface SkillMapLayout {
  /** False when there are too many groups (or none) for the ring: use the vertical list. */
  radial: boolean
  center: { x: number; y: number }
  nodes: SkillMapNode[]
}

const round = (n: number) => Math.round(n * 10) / 10

/**
 * Positions for `count` groups, starting at the top and going clockwise.
 * Each wire bends a little to the same side, so together they look like a gentle swirl.
 */
export const skillMapLayout = (count: number): SkillMapLayout => {
  const { width, height } = SKILL_MAP_BOX
  const center = { x: width / 2, y: height / 2 }
  const n = Math.max(0, Math.floor(count))
  const radial = n >= 1 && n <= SKILL_MAP_MAX_RADIAL
  const rx = 370
  const ry = 215

  const nodes = Array.from({ length: n }, (_, i): SkillMapNode => {
    const angle = (-90 + (i * 360) / n) * (Math.PI / 180)
    const x = round(center.x + rx * Math.cos(angle))
    const y = round(center.y + ry * Math.sin(angle))
    // Control point: the wire's midpoint, pushed sideways by 12% of its length.
    const dx = x - center.x
    const dy = y - center.y
    const qx = round(center.x + dx / 2 - dy * 0.12)
    const qy = round(center.y + dy / 2 + dx * 0.12)
    // The visible stretch, measured on the straight line (the bend adds only ~2% length).
    const length = Math.hypot(dx, dy) || 1
    const ux = Math.abs(dx) / length
    const uy = Math.abs(dy) / length
    const intoCard = Math.min(ux ? CARD_HALF.width / ux : Infinity, uy ? CARD_HALF.height / uy : Infinity)
    const sparkFrom = Math.min(0.45, ME_RADIUS / length)
    const sparkTo = Math.max(sparkFrom + 0.1, 1 - intoCard / length)
    return {
      x,
      y,
      left: `${round((x / width) * 100)}%`,
      top: `${round((y / height) * 100)}%`,
      path: `M ${center.x} ${center.y} Q ${qx} ${qy} ${x} ${y}`,
      sparkFrom: Math.round(sparkFrom * 1000) / 1000,
      sparkTo: Math.round(Math.min(1, sparkTo) * 1000) / 1000,
    }
  })

  return { radial, center, nodes }
}
