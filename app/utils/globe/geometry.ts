// Particle data for the globe: land and coast on the continents (from the land bitmap), sparse
// ocean, trains of drifters just above the surface, and faint haze in the atmosphere. No three.js
// here, so tests can import it.
//
// Every particle picks its kind at random and lands uniformly on the sphere, so any first N
// particles still cover the whole globe: drawing fewer (setDrawRange) never leaves a gap.
import type { GlobeData } from '../../types/globe.types'
import { GlobeKind } from '../../types/globe.types'
import { clamp, createRandom } from '../particles/math'
import { createNoise3D, fbm } from '../particles/noise'
import { isCoast, maskCell, type LandMask } from './land'

const DEG = Math.PI / 180
const STREAMS = 7
const TRAINS_PER_STREAM = 4
/** Length of a drifter train, in radians along its orbit. */
const TRAIN_LENGTH = 0.2
/** Each particle of a train orbits a slightly different axis, so a train is a soft streak, not a line. */
const TRAIN_SPREAD = 0.018

type Vec3 = [number, number, number]

/** Latitude and longitude (degrees) to a unit vector: +y north, longitude 0 toward +z, 90°E toward +x. */
export function toDirection(lat: number, lon: number): Vec3 {
  const c = Math.cos(lat * DEG)
  return [c * Math.sin(lon * DEG), Math.sin(lat * DEG), c * Math.cos(lon * DEG)]
}

export function toLatLon([x, y, z]: Vec3): [lat: number, lon: number] {
  return [Math.asin(clamp(y, -1, 1)) / DEG, Math.atan2(x, z) / DEG]
}

const normalize = ([x, y, z]: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** A uniformly random unit vector. */
function onSphere(random: () => number): Vec3 {
  const y = random() * 2 - 1
  const a = random() * Math.PI * 2
  const r = Math.sqrt(1 - y * y)
  return [r * Math.sin(a), y, r * Math.cos(a)]
}

/** Two unit vectors that, with `axis`, make a right-handed frame. */
function frame(axis: Vec3): [Vec3, Vec3] {
  const helper: Vec3 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const e1 = normalize(cross(helper, axis))
  return [e1, cross(axis, e1)]
}

export function generateGlobe(count: number, seed: number, mask: LandMask, mix: { ocean: number; drifter: number; haze: number }): GlobeData {
  const random = createRandom(seed)
  const noise = createNoise3D(createRandom(seed ^ 0x9e3779b9))
  const positions = new Float32Array(count * 3)
  const seeds = new Float32Array(count * 4)
  const axes = new Float32Array(count * 3)
  const counts = { ocean: 0, land: 0, coast: 0, drifter: 0, haze: 0 }

  // Orbits for the drifter trains, mostly inclined like satellites; each has its own speed.
  const streams = Array.from({ length: STREAMS }, () => {
    const axis = normalize([random() - 0.5, 1.2 + random(), random() - 0.5])
    return { axis, speed: random(), altitude: 1.02 + random() * 0.025, offset: random() }
  })

  const landAt = (dir: Vec3) => {
    const [lat, lon] = toLatLon(dir)
    const [x, y] = maskCell(mask, lat, lon)
    return mask.bits[y * mask.width + x] === 1 ? { x, y } : null
  }

  const put = (i: number, dir: Vec3, radius: number, axis: Vec3, sx: number, sy: number, sz: number, kind: GlobeKind) => {
    const p = i * 3
    const q = i * 4
    positions[p] = dir[0] * radius
    positions[p + 1] = dir[1] * radius
    positions[p + 2] = dir[2] * radius
    axes[p] = axis[0]
    axes[p + 1] = axis[1]
    axes[p + 2] = axis[2]
    seeds[q] = sx
    seeds[q + 1] = sy
    seeds[q + 2] = sz
    seeds[q + 3] = kind
  }
  const tangent = (dir: Vec3): Vec3 => normalize(cross(dir, onSphere(random)))

  for (let i = 0; i < count; i++) {
    const pick = random()

    if (pick < mix.ocean) {
      // Ocean: uniform over the water, faint.
      let dir = onSphere(random)
      for (let tries = 0; tries < 32 && landAt(dir); tries++) dir = onSphere(random)
      put(i, dir, 1, tangent(dir), random(), random(), random(), GlobeKind.ocean)
      counts.ocean++
      continue
    }

    if (pick < mix.ocean + mix.drifter) {
      // Drifters: most ride in trains along a few orbits (brightest at the head), the rest alone.
      if (random() < 0.75) {
        const s = Math.floor(random() * STREAMS)
        const stream = streams[s]!
        const [e1, e2] = frame(stream.axis)
        const train = Math.floor(random() * TRAINS_PER_STREAM)
        const along = Math.pow(random(), 1.6) // more particles toward the head
        const angle = ((train + stream.offset) / TRAINS_PER_STREAM) * Math.PI * 2 - along * TRAIN_LENGTH
        const c = Math.cos(angle)
        const sn = Math.sin(angle)
        const dir: Vec3 = [e1[0] * c + e2[0] * sn, e1[1] * c + e2[1] * sn, e1[2] * c + e2[2] * sn]
        // Tilt the particle's orbit a little around the train's direction of travel.
        const ahead = normalize(cross(stream.axis, dir))
        const tilt = (random() - 0.5) * 2 * TRAIN_SPREAD
        const axis = normalize([stream.axis[0] + ahead[0] * tilt, stream.axis[1] + ahead[1] * tilt, stream.axis[2] + ahead[2] * tilt])
        const onOrbit = normalize(cross(cross(axis, dir), axis))
        // The whole train shares one speed (aSeed.z), so it keeps together.
        put(i, onOrbit, stream.altitude + (random() - 0.5) * 0.006, axis, random() * 0.6, Math.pow(1 - along, 1.5), stream.speed, GlobeKind.drifter)
      } else {
        const dir = onSphere(random)
        put(i, dir, 1.012 + random() * 0.04, tangent(dir), random() * 0.6, 0.35 + random() * 0.4, random(), GlobeKind.drifter)
      }
      counts.drifter++
      continue
    }

    if (pick < mix.ocean + mix.drifter + mix.haze) {
      // Haze: thicker near the surface, turning slowly around axes close to the poles.
      const dir = onSphere(random)
      const axis = normalize([(random() - 0.5) * 0.6, 1, (random() - 0.5) * 0.6])
      put(i, dir, 1.015 + Math.pow(random(), 2) * 0.24, axis, random(), random(), random(), GlobeKind.haze)
      counts.haze++
      continue
    }

    // Land: uniform over the continents. Coasts are drawn brighter; inland brightness follows
    // a noise field, so the land has some texture instead of a flat fill.
    let dir = onSphere(random)
    let cell = landAt(dir)
    for (let tries = 0; tries < 64 && !cell; tries++) {
      dir = onSphere(random)
      cell = landAt(dir)
    }
    if (!cell) {
      // No land found (a broken mask): keep the particle as ocean rather than loop forever.
      put(i, dir, 1, tangent(dir), random(), random(), random(), GlobeKind.ocean)
      counts.ocean++
      continue
    }
    const coast = isCoast(mask, cell.x, cell.y)
    const texture = fbm(noise, dir[0] * 2.6, dir[1] * 2.6, dir[2] * 2.6, 3)
    const bright = coast
      ? 0.72 + random() * 0.27
      : clamp(0.5 + texture * 0.42 + (random() - 0.5) * 0.3, 0, 0.999)
    put(i, dir, 1 + random() * 0.004, tangent(dir), random(), bright, random(), coast ? GlobeKind.coast : GlobeKind.land)
    if (coast) counts.coast++
    else counts.land++
  }

  return { positions, seeds, axes, counts }
}
