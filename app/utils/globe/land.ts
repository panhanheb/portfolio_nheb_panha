// Reads the land bitmap in landMask.ts (made by scripts/build-land-mask.mjs). No three.js here,
// so tests can import it.

export interface LandMaskSource {
  width: number
  height: number
  /** Per row, alternating water and land run lengths as LEB128 varints, then base64. */
  data: string
}

export interface LandMask {
  width: number
  height: number
  /** 1 for land, 0 for water; row 0 is the northernmost, column 0 is at 180°W. */
  bits: Uint8Array
}

function base64Bytes(text: string): Uint8Array {
  if (typeof atob === 'function') return Uint8Array.from(atob(text), c => c.charCodeAt(0))
  return new Uint8Array(Buffer.from(text, 'base64'))
}

/** Unpacks the run lengths. Throws if a row doesn't add up to the width. */
export function decodeLandMask(source: LandMaskSource): LandMask {
  const { width, height } = source
  const bytes = base64Bytes(source.data)
  const bits = new Uint8Array(width * height)
  let at = 0
  const varint = () => {
    let value = 0
    let shift = 0
    let byte = 0
    do {
      byte = bytes[at++]!
      value |= (byte & 127) << shift
      shift += 7
    } while (byte & 128)
    return value
  }
  for (let y = 0; y < height; y++) {
    let x = 0
    let land = 0
    while (x < width) {
      if (at >= bytes.length) throw new Error('land mask: data ends early')
      const run = varint()
      if (land) bits.fill(1, y * width + x, y * width + x + run)
      x += run
      land ^= 1
    }
    if (x !== width) throw new Error(`land mask: row ${y} is ${x} wide, not ${width}`)
  }
  return { width, height, bits }
}

/** The bitmap cell for a latitude and longitude, in degrees. */
export function maskCell(mask: LandMask, lat: number, lon: number): [x: number, y: number] {
  const x = Math.floor((((lon + 180) / 360) % 1 + 1) % 1 * mask.width) % mask.width
  const y = Math.min(mask.height - 1, Math.max(0, Math.floor(((90 - lat) / 180) * mask.height)))
  return [x, y]
}

export function isLand(mask: LandMask, lat: number, lon: number): boolean {
  const [x, y] = maskCell(mask, lat, lon)
  return mask.bits[y * mask.width + x] === 1
}

/** Land within `reach` cells of water (wrapping around the antimeridian). */
export function isCoast(mask: LandMask, x: number, y: number, reach = 2): boolean {
  const { width, height, bits } = mask
  if (bits[y * width + x] !== 1) return false
  for (let dy = -reach; dy <= reach; dy += reach) {
    const yy = y + dy
    if (yy < 0 || yy >= height) continue
    for (let dx = -reach; dx <= reach; dx += reach) {
      if (bits[yy * width + ((x + dx + width) % width)] === 0) return true
    }
  }
  return false
}
