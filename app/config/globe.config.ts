// Settings for the particle globe (components/backgrounds/ParticleGlobe.client.vue). The
// component's props override `globeConfig`; the rest is tuned here.
import type { GlobeConfig } from '../types/globe.types'
import type { DeviceTier } from '../types/particle.types'
import { performanceConfig } from './particle.config'

export const globeConfig: GlobeConfig = {
  background: '#000000',
  color: '#E5E7EB',
  oceanColor: '#94A3B8',
  glowColor: '#CBD5E1',
  particleCount: 48000,
  particleSize: 1.6,
  opacity: 1,
  speed: 1,
  rotationSpeed: 0.06,
  waveStrength: 1,
  glow: 1,
  depthOfField: 1,
  interactive: true,
  draggable: true,
  autoRotate: true,
  responsive: true,
  maxPixelRatio: 1.75,
  startLongitude: 105,
  tilt: 23.4,
  scale: 1,
}

/** Particles allowed with `responsive`, whatever the device. */
export const globeDensity = { min: 15000, max: 80000 }

/** Share of `particleCount` per device class: 80,000 on a large desktop, 15,000 on a weak phone. */
export const globeTierFactor: Record<DeviceTier, number> = {
  high: 80 / 48,
  standard: 1,
  laptop: 40 / 48,
  tablet: 28 / 48,
  mobile: 20 / 48,
  low: 15 / 48,
}

/** Share of the particles of each kind. Land takes the rest. */
export const globeMix = {
  ocean: 0.14,
  drifter: 0.025,
  haze: 0.04,
}

/** The frame-rate check: the same as the particle background, but never under 15,000 particles. */
export const globePerformance = { ...performanceConfig, minParticles: globeDensity.min }

export const globeTiming = {
  /** The particles gather into the globe. */
  intro: 2.8,
  /** The camera comes in from `introZoom` times its distance. */
  introZoomDuration: 3.6,
  introZoom: 1.35,
  /** The globe starts turning this many times faster and slows to its speed. */
  introSpin: 5,
  /** After a drag, the turn waits this long, then eases back in. */
  resumeDelay: 1.2,
  resumeDuration: 2.6,
}

export const globeControls = {
  /** 1: the surface under the pointer follows it. */
  dragSpeed: 1,
  /** How fast the spin of a flicked globe dies down, per second. */
  friction: 2.4,
  /** Lean limit from dragging, in radians. */
  maxPitch: 0.9,
  /** Lean toward the pointer, in radians at the frame's edge. */
  followYaw: 0.2,
  followPitch: 0.12,
  /** How fast the follow and parallax catch up, per second. */
  smoothing: 3.5,
}

export const globeCamera = {
  fov: 32,
  /** The frame fits this many globe radii from the center (room for the atmosphere). */
  fit: 1.32,
  /** Elevation: the camera looks from a little above the equator, in radians. */
  pitch: 0.28,
  /** Slow drift of the camera, in globe radii, and the breathing zoom. */
  drift: 0.06,
  zoom: 0.025,
  /** Parallax: how far the camera moves toward the pointer, in globe radii. */
  parallax: 0.16,
}

/** Key light, from the upper left and in front: the right limb falls into night. */
export const globeLight: [x: number, y: number, z: number] = [-0.62, 0.42, 0.66]

export const globeSeed = 0x6e0b
