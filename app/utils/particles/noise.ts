// 3D simplex noise on the CPU, used to shape the nebula and fluid formations once, when they are
// built. The motion itself runs on the GPU (shaders/noise.glsl).
// Algorithm: Stefan Gustavson, "Simplex noise demystified" (2005), public domain.

const GRAD3 = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0,
  1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1,
  0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1,
])
const F3 = 1 / 3
const G3 = 1 / 6

export type Noise3D = (x: number, y: number, z: number) => number

/** A noise function with values in about [-1, 1], shuffled by `random` so it is repeatable. */
export function createNoise3D(random: () => number): Noise3D {
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = p[i]!
    p[i] = p[j]!
    p[j] = swap
  }
  const perm = new Uint8Array(512)
  const permMod12 = new Uint8Array(512)
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255]!
    permMod12[i] = perm[i]! % 12
  }

  const corner = (gi: number, x: number, y: number, z: number) => {
    let t = 0.6 - x * x - y * y - z * z
    if (t < 0) return 0
    t *= t
    return t * t * (GRAD3[gi]! * x + GRAD3[gi + 1]! * y + GRAD3[gi + 2]! * z)
  }

  return (x, y, z) => {
    const s = (x + y + z) * F3
    const i = Math.floor(x + s)
    const j = Math.floor(y + s)
    const k = Math.floor(z + s)
    const t = (i + j + k) * G3
    const x0 = x - (i - t)
    const y0 = y - (j - t)
    const z0 = z - (k - t)

    // Which simplex (of six) the point is in.
    let i1, j1, k1, i2, j2, k2
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0 }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1 }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1 }
    } else {
      if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1 }
      else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1 }
      else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0 }
    }

    const ii = i & 255
    const jj = j & 255
    const kk = k & 255
    const gi0 = permMod12[ii + perm[jj + perm[kk]!]!]! * 3
    const gi1 = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]!]!]! * 3
    const gi2 = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]!]!]! * 3
    const gi3 = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]!]!]! * 3

    return 32 * (
      corner(gi0, x0, y0, z0)
      + corner(gi1, x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3)
      + corner(gi2, x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3)
      + corner(gi3, x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3)
    )
  }
}

/** Fractal noise: a few octaves of `noise` added together, still in about [-1, 1]. */
export function fbm(noise: Noise3D, x: number, y: number, z: number, octaves = 3): number {
  let sum = 0
  let amplitude = 1
  let frequency = 1
  let total = 0
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * frequency, y * frequency, z * frequency) * amplitude
    total += amplitude
    amplitude *= 0.5
    frequency *= 2
  }
  return sum / total
}
