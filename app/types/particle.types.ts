// Types for the organic particle background (components/backgrounds/OrganicParticleBackground.client.vue).

/** A formation the particles can take. `morph` is not a shape: it cycles through `sequence`. */
export type ParticleStyle =
  | 'sphere'
  | 'wave'
  | 'vortex'
  | 'nebula'
  | 'galaxy'
  | 'fluid'
  | 'neural'
  | 'ribbon'
  | 'morph'
  | 'ambient'

/** The styles that are real shapes, with their own particle positions. */
export type ShapeStyle = Exclude<ParticleStyle, 'morph'>

export interface ParticleConfig {
  /** CSS color behind the particles, or 'transparent'. */
  background: string
  /** Base particle color (hex). Each particle is drawn a little lighter or darker. */
  color: string
  /** Particles on a standard desktop. With `responsive`, other devices get a share of it. */
  particleCount: number
  /** Particle size in CSS pixels at the camera's distance. */
  particleSize: number
  opacity: number
  /** Speed of the organic motion (noise, waves, breathing). */
  speed: number
  /** Turn speed in radians per second. */
  rotationSpeed: number
  /** Strength of the noise deformation. */
  morphStrength: number
  /** Frequency of the noise deformation: higher gives smaller ripples. */
  noiseScale: number
  /** Particles move away from the pointer, and the camera follows it a little. */
  interactive: boolean
  autoRotate: boolean
  /** Adapt the particle count to the device, and lower it while frames are slow. */
  responsive: boolean
  maxPixelRatio: number
  style: ParticleStyle
  /** Where the formation sits on wide screens, from -1 to 1 on each axis (0, 0 is the center).
      On portrait screens the formation is centered horizontally. */
  focus: [number, number]
  /** Size of the formation; 1 fits a sphere of about a third of the canvas height. */
  scale: number
  /** 'additive' makes overlapping particles glow (for dark backgrounds); 'normal' draws them
      as plain dots, so dark particles show on a light background. */
  blend: 'additive' | 'normal'
  /** The shapes that `style: 'morph'` moves through, in order, then back to the first. */
  sequence: ShapeStyle[]
}

/** How a shape moves once formed. Each value is a weight for one motion in the vertex shader. */
export interface StyleMotion {
  /** Noise pushes particles in and out along their radius (blobs, spheres). */
  radial: number
  /** A slow noise flow field drifts particles around (smoke). */
  flow: number
  /** Sine waves lift particles up and down. */
  wave: number
  /** A bounded twist around the vertical axis. */
  swirl: number
  /** The whole shape grows and shrinks slowly. */
  breath: number
  /** Multiplies the turn speed. */
  spin: number
  /** Tilt toward the camera, in radians (shows the face of flat shapes). */
  tilt: number
}

export interface MorphTiming {
  /** Seconds a shape stays before `morph` moves on. */
  hold: number
  /** Seconds a transition between two shapes takes. */
  transition: number
  /** How far particles spread halfway through a transition, in world units. */
  scatter: number
  /** Seconds of the opening, where the particles gather from a wide spread. */
  intro: number
  /** How far particles are spread when the opening starts. */
  introScatter: number
}

/** The values the animation controller hands the renderer each frame. */
export interface AnimationFrame {
  /** 0 shows buffer slot 0, 1 shows slot 1; values between blend the two shapes. */
  morph: number
  scatter: number
  /** 0 to 1 while the particles fade in at the start. */
  intro: number
  motion: StyleMotion
}

export interface PointerValues {
  /** Pointer position in the canvas, -1 to 1 (y up). */
  x: number
  y: number
  /** 0 when the pointer is away, 1 when it is over the canvas. */
  strength: number
  /** Smoothed pointer offset for the camera parallax. */
  parallaxX: number
  parallaxY: number
}

export type DeviceTier = 'high' | 'standard' | 'laptop' | 'tablet' | 'mobile' | 'low'

export interface DeviceEnv {
  /** Viewport width in CSS pixels. */
  width: number
  cores: number
  /** navigator.deviceMemory in GB, where the browser reports it. */
  memory?: number
  coarsePointer: boolean
  saveData: boolean
  /** The WebGL renderer string, used to spot software rendering. */
  gpu: string
}

/** loading: three.js is on its way. running/paused: animating, or stopped while hidden.
    static: one still frame (reduced motion). fallback: no WebGL, so a CSS backdrop shows. */
export type ParticleState = 'idle' | 'loading' | 'running' | 'paused' | 'static' | 'fallback'
