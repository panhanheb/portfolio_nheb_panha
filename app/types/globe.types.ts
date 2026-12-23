// Types for the particle globe (components/backgrounds/ParticleGlobe.client.vue).

import type { ParticleState } from './particle.types'

/** Same states as the particle background: idle, loading, running, paused, static, fallback. */
export type GlobeState = ParticleState

/** What each particle is; stored in aSeed.w and read by the vertex shader. */
export const GlobeKind = {
  ocean: 0,
  land: 1,
  coast: 2,
  /** Travels in short trains just above the surface. */
  drifter: 3,
  /** Floats in the atmosphere, very faint. */
  haze: 4,
} as const
export type GlobeKind = (typeof GlobeKind)[keyof typeof GlobeKind]

export interface GlobeConfig {
  /** CSS color behind the canvas. */
  background: string
  /** Land particles, sRGB hex. */
  color: string
  /** Ocean and haze particles. */
  oceanColor: string
  /** The atmosphere around the globe. */
  glowColor: string
  /** Particles on a standard desktop. With `responsive`, other devices get between 15,000 and 80,000. */
  particleCount: number
  /** Particle size in CSS pixels, for a globe about 500 pixels across. */
  particleSize: number
  opacity: number
  /** Speed of the organic motion (waves, twinkling, breathing, drift). */
  speed: number
  /** Turn speed in radians per second. */
  rotationSpeed: number
  /** Strength of the surface waves, pulses and flow. 0 turns them off. */
  waveStrength: number
  /** Strength of the atmosphere glow. 0 turns it off. */
  glow: number
  /** Strength of the depth-of-field blur. 0 turns it off. */
  depthOfField: number
  /** The globe leans toward the pointer and the camera follows it a little. */
  interactive: boolean
  /** Drag (mouse, pen or finger) turns the globe, with inertia after release. */
  draggable: boolean
  autoRotate: boolean
  /** Picks the count per device and lowers it while frames are slow. */
  responsive: boolean
  maxPixelRatio: number
  /** Longitude facing the camera at the start, in degrees east. */
  startLongitude: number
  /** Axial tilt in degrees, leaning the north pole to the right. */
  tilt: number
  /** Size of the globe in its frame; 1 leaves room for the atmosphere. */
  scale: number
}

/** Particle data for one globe: built once, uploaded once. */
export interface GlobeData {
  /** Unit direction times the radius (1 on the surface, more for drifters and haze). */
  positions: Float32Array
  /** Per particle: x size, y brightness, z phase, all in [0, 1); w the GlobeKind. */
  seeds: Float32Array
  /** Per particle: the axis a drifter or haze particle turns around; a surface tangent otherwise. */
  axes: Float32Array
  /** How many particles of each kind, for tests and debugging. */
  counts: Record<keyof typeof GlobeKind, number>
}

/** What the scene hands the renderer each frame. */
export interface GlobeFrame {
  /** Motion time in seconds, times the speed. */
  time: number
  /** Turn around the globe's axis, in radians (auto-rotation and drag together). */
  yaw: number
  /** Lean toward or away from the camera, in radians. */
  pitch: number
  /** Extra turn and lean toward the pointer, in radians. */
  followYaw: number
  followPitch: number
  /** Camera offset toward the pointer, -1 to 1. */
  parallaxX: number
  parallaxY: number
  /** 0 to 1 while the particles gather at the start. */
  intro: number
  /** Atmosphere fade-in, 0 to 1. */
  glow: number
  /** Camera distance factor: above 1 is further away (the opening zoom). */
  zoom: number
}

/** Output of the drag and pointer controller, once per frame. */
export interface GlobeControlFrame {
  /** Turn added since the last frame, by drag or inertia. */
  yaw: number
  /** Lean from dragging, accumulated, in radians. */
  pitch: number
  followYaw: number
  followPitch: number
  parallaxX: number
  parallaxY: number
  dragging: boolean
}
