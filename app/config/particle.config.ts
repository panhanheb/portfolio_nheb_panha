// Settings for the organic particle background. The component's props default to `particleConfig`;
// the other values here tune the motion, the devices and the interaction, and have no props.
import type { DeviceTier, MorphTiming, ParticleConfig, ShapeStyle, StyleMotion } from '../types/particle.types'

export const particleConfig: ParticleConfig = {
  background: '#000000',
  color: '#E5E7EB',
  particleCount: 12000,
  particleSize: 1.2,
  opacity: 0.8,
  speed: 0.3,
  rotationSpeed: 0.15,
  morphStrength: 0.8,
  noiseScale: 1.5,
  interactive: true,
  autoRotate: true,
  responsive: true,
  maxPixelRatio: 1.5,
  style: 'sphere',
  focus: [0, 0],
  scale: 1.1,
  blend: 'additive',
  sequence: ['sphere', 'wave', 'vortex', 'nebula'],
}

export const morphTiming: MorphTiming = {
  hold: 9,
  transition: 4.5,
  scatter: 0.85,
  intro: 2.8,
  introScatter: 2.6,
}

/** How each shape moves once formed (see StyleMotion). Transitions blend these values too. */
export const styleMotion: Record<ShapeStyle, StyleMotion> = {
  sphere: { radial: 1, flow: 0.25, wave: 0, swirl: 0.15, breath: 1, spin: 1, tilt: 0.15 },
  wave: { radial: 0, flow: 0.45, wave: 1, swirl: 0, breath: 0.3, spin: 0.25, tilt: 0.5 },
  vortex: { radial: 0.2, flow: 0.25, wave: 0, swirl: 1, breath: 0.5, spin: 2.2, tilt: 0.12 },
  nebula: { radial: 0.3, flow: 1, wave: 0.1, swirl: 0.2, breath: 0.6, spin: 0.5, tilt: 0.1 },
  galaxy: { radial: 0, flow: 0.15, wave: 0.05, swirl: 0.4, breath: 0.3, spin: 1.6, tilt: 0.75 },
  fluid: { radial: 1.8, flow: 0.5, wave: 0, swirl: 0.3, breath: 1.2, spin: 0.8, tilt: 0.15 },
  neural: { radial: 0.15, flow: 0.2, wave: 0, swirl: 0, breath: 0.6, spin: 0.7, tilt: 0.12 },
  ribbon: { radial: 0, flow: 0.3, wave: 0.6, swirl: 0.25, breath: 0.3, spin: 0.35, tilt: 0.1 },
  ambient: { radial: 0, flow: 1.2, wave: 0.15, swirl: 0, breath: 0, spin: 0.15, tilt: 0 },
}

/** Share of `particleCount` per device tier. With the default 12,000 this gives
    20,000 / 12,000 / 8,000 / 6,000 / 4,000 / 1,500. Starting points: the frame-rate check
    lowers the count further on a device that can't keep up. */
export const deviceTierFactor: Record<DeviceTier, number> = {
  high: 20 / 12,
  standard: 1,
  laptop: 8 / 12,
  tablet: 6 / 12,
  mobile: 4 / 12,
  low: 1.5 / 12,
}

export const performanceConfig = {
  /** Frames per second below which the particle count is lowered. */
  minFps: 45,
  /** Seconds of frames averaged for each check. */
  sampleWindow: 2,
  /** Seconds ignored after a start or resume, while the browser settles. */
  warmup: 1.5,
  /** Each step down keeps this share of the particles. */
  stepDown: 0.72,
  /** Never draw fewer than this. */
  minParticles: 1200,
  /** Pixel ratio scale once the count is at its floor and frames are still slow. */
  lowPixelScale: 0.75,
}

export const interactionConfig = {
  /** Reach of the pointer, as a share of the canvas height. */
  radius: 0.36,
  /** How far particles move away from the pointer, in world units. */
  push: 0.5,
  /** How far the camera follows the pointer, in world units. */
  parallax: 0.35,
  /** Higher follows the pointer faster. */
  smoothing: 5,
}

export const cameraConfig = {
  fov: 50,
  /** Camera position: a little above the formation, so flat shapes show their face. */
  position: [0, 1.2, 6] as [x: number, y: number, z: number],
}

/** Seed for the shapes and particle variations, so every visit draws the same formations. */
export const particleSeed = 0x5eed
