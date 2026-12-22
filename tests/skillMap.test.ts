import { describe, expect, it } from 'vitest'
import { SKILL_MAP_BOX, SKILL_MAP_MAX_RADIAL, skillMapLayout } from '#shared/skillMap'

// A card is 22% of the box wide (220 units); allow ~110 units of height for title + icons.
const CARD_W = 220
const CARD_H = 110

describe('skillMapLayout', () => {
  it('uses the ring for 1-8 groups and the list otherwise', () => {
    expect(skillMapLayout(0).radial).toBe(false)
    for (let n = 1; n <= SKILL_MAP_MAX_RADIAL; n++) expect(skillMapLayout(n).radial, `${n} groups`).toBe(true)
    expect(skillMapLayout(SKILL_MAP_MAX_RADIAL + 1).radial).toBe(false)
  })

  it('starts at the top, in the middle', () => {
    const { nodes, center } = skillMapLayout(5)
    expect(nodes[0]!.x).toBe(center.x)
    expect(nodes[0]!.y).toBeLessThan(center.y)
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('keeps %i cards inside the box without overlapping', (n) => {
    const { nodes } = skillMapLayout(n)
    expect(nodes).toHaveLength(n)
    for (const node of nodes) {
      expect(node.x - CARD_W / 2).toBeGreaterThanOrEqual(0)
      expect(node.x + CARD_W / 2).toBeLessThanOrEqual(SKILL_MAP_BOX.width)
      expect(node.y - CARD_H / 2).toBeGreaterThanOrEqual(0)
      expect(node.y + CARD_H / 2).toBeLessThanOrEqual(SKILL_MAP_BOX.height)
    }
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const apart = Math.abs(nodes[a]!.x - nodes[b]!.x) >= CARD_W || Math.abs(nodes[a]!.y - nodes[b]!.y) >= CARD_H
        expect(apart, `cards ${a} and ${b} of ${n} overlap`).toBe(true)
      }
    }
  })

  it('draws each wire from the centre to its card, and matches the CSS position', () => {
    const { nodes, center } = skillMapLayout(5)
    for (const node of nodes) {
      expect(node.path.startsWith(`M ${center.x} ${center.y} Q `)).toBe(true)
      expect(node.path.endsWith(` ${node.x} ${node.y}`)).toBe(true)
      expect(parseFloat(node.left)).toBeCloseTo((node.x / SKILL_MAP_BOX.width) * 100, 1)
      expect(parseFloat(node.top)).toBeCloseTo((node.y / SKILL_MAP_BOX.height) * 100, 1)
    }
  })

  it('runs sparks only on the visible stretch between your photo and the card', () => {
    for (let n = 1; n <= SKILL_MAP_MAX_RADIAL; n++) {
      for (const node of skillMapLayout(n).nodes) {
        expect(node.sparkFrom, `${n} groups`).toBeGreaterThan(0)
        expect(node.sparkTo - node.sparkFrom, `${n} groups`).toBeGreaterThanOrEqual(0.1)
        expect(node.sparkTo, `${n} groups`).toBeLessThan(1)
      }
    }
    // A sideways wire enters its wide card early; a vertical one later.
    const [top, side] = skillMapLayout(4).nodes
    expect(side!.sparkTo).toBeLessThan(top!.sparkTo + 0.1)
  })

  it('keeps cards clear of your photo in the middle', () => {
    for (let n = 1; n <= SKILL_MAP_MAX_RADIAL; n++) {
      const { nodes, center } = skillMapLayout(n)
      for (const node of nodes) {
        // The photo and name take about 200 x 230 units around the centre.
        const clear = Math.abs(node.x - center.x) >= CARD_W / 2 + 100 || Math.abs(node.y - center.y) >= CARD_H / 2 + 115
        expect(clear, `${n} groups: a card covers the photo`).toBe(true)
      }
    }
  })
})
