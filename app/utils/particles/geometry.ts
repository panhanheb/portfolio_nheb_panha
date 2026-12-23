// Particle positions for each formation, built once on the CPU and uploaded to the GPU.
// Every particle is sampled at random (seeded), so any first N particles are spread evenly over
// the whole shape: the renderer can draw fewer of them on slow devices without leaving gaps.
import type { ShapeStyle } from '../../types/particle.types'
import { createRandom, gaussian, hashString, lerp, smoothstep } from './math'
import { createNoise3D, fbm } from './noise'

type Write = (index: number, x: number, y: number, z: number) => void
type Generator = (count: number, random: () => number, write: Write) => void

const TAU = Math.PI * 2

/** A random direction, as the unit vector (x, y, z). */
function direction(random: () => number): [number, number, number] {
  const cosPhi = 2 * random() - 1
  const sinPhi = Math.sqrt(1 - cosPhi * cosPhi)
  const theta = random() * TAU
  return [sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta)]
}

const sphere: Generator = (count, random, write) => {
  const radius = 1.65
  for (let i = 0; i < count; i++) {
    const [dx, dy, dz] = direction(random)
    // Most particles on a thin shell, a tenth inside it for depth.
    const r = random() < 0.9 ? radius * (1 + gaussian(random) * 0.018) : radius * Math.cbrt(random()) * 0.92
    write(i, dx * r, dy * r, dz * r)
  }
}

const wave: Generator = (count, random, write) => {
  for (let i = 0; i < count; i++) {
    const x = (random() - 0.5) * 10
    const z = (random() - 0.5) * 4.6 - 0.3
    // A thin rolling sheet, with some loose haze above and below it.
    const spread = random() < 0.15 ? 0.35 : 0.06
    const y = Math.sin(x * 0.6 + z * 0.4) * 0.32 + Math.sin(z * 1.1) * 0.18 - 0.35 + gaussian(random) * spread
    write(i, x, y, z)
  }
}

const vortex: Generator = (count, random, write) => {
  const arms = 5
  for (let i = 0; i < count; i++) {
    if (random() < 0.14) {
      // A thin core along the axis.
      write(i, gaussian(random) * 0.12, (random() - 0.5) * 3.6, gaussian(random) * 0.12)
      continue
    }
    // A funnel that widens upward, wound into soft spiral arms.
    const h = random()
    const r = (0.22 + Math.pow(h, 1.4) * 1.9) * (1 + gaussian(random) * 0.08)
    const angle = Math.floor(random() * arms) * (TAU / arms) + h * 6 + gaussian(random) * 0.35
    write(i, Math.cos(angle) * r, (h - 0.5) * 3.6, Math.sin(angle) * r)
  }
}

const nebula: Generator = (count, random, write) => {
  const noise = createNoise3D(random)
  for (let i = 0; i < count; i++) {
    // A soft cloud, kept denser where the noise is high: wisps and gaps like smoke.
    let x = 0
    let y = 0
    let z = 0
    for (let tries = 0; tries < 24; tries++) {
      x = gaussian(random) * 1.9
      y = gaussian(random) * 1.05
      z = gaussian(random) * 1.5
      if (random() < smoothstep(-0.05, 0.45, fbm(noise, x * 0.55, y * 0.55, z * 0.55))) break
    }
    write(i, x, y, z)
  }
}

const galaxy: Generator = (count, random, write) => {
  const arms = 4
  for (let i = 0; i < count; i++) {
    if (random() < 0.12) {
      // The bright bulge in the middle.
      write(i, gaussian(random) * 0.32, gaussian(random) * 0.2, gaussian(random) * 0.32)
      continue
    }
    const r = 0.2 + Math.pow(random(), 1.25) * 3
    const angle = Math.floor(random() * arms) * (TAU / arms) + r * 1.35 + gaussian(random) * (0.32 / (0.5 + r * 0.45))
    write(i, Math.cos(angle) * r, gaussian(random) * 0.07 * (1.25 - r / 3.2), Math.sin(angle) * r)
  }
}

const fluid: Generator = (count, random, write) => {
  const noise = createNoise3D(random)
  const radius = 1.5
  for (let i = 0; i < count; i++) {
    const [dx, dy, dz] = direction(random)
    // A lumpy blob: the radius follows low-frequency noise around the surface.
    const lump = 1 + fbm(noise, dx * 1.2, dy * 1.2, dz * 1.2, 2) * 0.35
    const depth = random() < 0.72 ? 1 + gaussian(random) * 0.02 : Math.cbrt(random()) * 0.9
    const r = radius * lump * depth
    write(i, dx * r, dy * r, dz * r)
  }
}

const neural: Generator = (count, random, write) => {
  // Nodes linked to their nearest neighbours; particles gather at the nodes and along the links.
  const nodes: [number, number, number][] = []
  for (let n = 0; n < 22; n++) nodes.push([(random() - 0.5) * 5.2, (random() - 0.5) * 3, (random() - 0.5) * 3])
  const dist2 = (a: [number, number, number], b: [number, number, number]) =>
    (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  const links: [number, number][] = []
  nodes.forEach((node, a) => {
    const nearest = nodes
      .map((other, b) => ({ b, d: dist2(node, other) }))
      .filter(({ b }) => b !== a)
      .sort((m, n) => m.d - n.d)
      .slice(0, 3)
    for (const { b } of nearest) {
      if (!links.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) links.push([a, b])
    }
  })
  for (let i = 0; i < count; i++) {
    if (random() < 0.3) {
      const node = nodes[Math.floor(random() * nodes.length)]!
      write(i, node[0] + gaussian(random) * 0.08, node[1] + gaussian(random) * 0.08, node[2] + gaussian(random) * 0.08)
      continue
    }
    const [a, b] = links[Math.floor(random() * links.length)]!
    const from = nodes[a]!
    const to = nodes[b]!
    const t = random()
    write(
      i,
      lerp(from[0], to[0], t) + gaussian(random) * 0.025,
      lerp(from[1], to[1], t) + gaussian(random) * 0.025,
      lerp(from[2], to[2], t) + gaussian(random) * 0.025,
    )
  }
}

const ribbon: Generator = (count, random, write) => {
  for (let i = 0; i < count; i++) {
    // Three twisting ribbons across the screen.
    const k = Math.floor(random() * 3)
    const s = random()
    const cy = Math.sin(s * TAU * 1.1 + k * 2.1) * 0.65 + (k - 1) * 0.45
    const cz = Math.cos(s * TAU * 0.7 + k * 1.3) * 1.1
    const width = (random() - 0.5) * 0.7
    const twist = s * Math.PI * 3 + k
    write(
      i,
      (s - 0.5) * 10 + gaussian(random) * 0.02,
      cy + Math.cos(twist) * width + gaussian(random) * 0.02,
      cz + Math.sin(twist) * width + gaussian(random) * 0.02,
    )
  }
}

const ambient: Generator = (count, random, write) => {
  for (let i = 0; i < count; i++) write(i, (random() - 0.5) * 12, (random() - 0.5) * 6.5, (random() - 0.5) * 7)
}

const generators: Record<ShapeStyle, Generator> = { sphere, wave, vortex, nebula, galaxy, fluid, neural, ribbon, ambient }

export const SHAPE_STYLES = Object.keys(generators) as ShapeStyle[]

/** Positions (x, y, z per particle) of `count` particles in the given formation. */
export function generateShape(style: ShapeStyle, count: number, seed = 1): Float32Array {
  const out = new Float32Array(count * 3)
  const random = createRandom(seed ^ hashString(style))
  generators[style](count, random, (i, x, y, z) => {
    out[i * 3] = x
    out[i * 3 + 1] = y
    out[i * 3 + 2] = z
  })
  return out
}

/** Per-particle variations: `seeds` holds 4 values in [0, 1) per particle (size, brightness,
    phase, twinkle speed), `directions` a unit vector per particle (where it drifts when the
    formation disperses). */
export function generateParticleSeeds(count: number, seed = 1): { seeds: Float32Array; directions: Float32Array } {
  const random = createRandom(seed ^ 0x9e3779b9)
  const seeds = new Float32Array(count * 4)
  const directions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = random()
    seeds[i * 4 + 1] = random()
    seeds[i * 4 + 2] = random()
    seeds[i * 4 + 3] = random()
    const [x, y, z] = direction(random)
    directions[i * 3] = x
    directions[i * 3 + 1] = y
    directions[i * 3 + 2] = z
  }
  return { seeds, directions }
}
