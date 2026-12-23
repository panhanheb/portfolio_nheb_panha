// Animation controller for the particle background: which formation shows, the transitions
// between formations (with dispersion and reconstruction), the `morph` cycle and the opening.
// Plain state, no three.js and no Vue reactivity: it runs once per frame.
import type { AnimationFrame, MorphTiming, ParticleStyle, ShapeStyle, StyleMotion } from '../../types/particle.types'
import { clamp, easeInOutCubic, easeOutCubic, lerp } from '../../utils/particles/math'

export interface ParticleAnimationOptions {
  style: ParticleStyle
  sequence: ShapeStyle[]
  timing: MorphTiming
  motion: Record<ShapeStyle, StyleMotion>
  /** Called partway through a `morph` hold, so the next shape can be built while the page is idle. */
  prepare?: (style: ShapeStyle) => void
  /** Writes a shape into a buffer slot, right before the transition to it starts. */
  upload: (slot: 0 | 1, style: ShapeStyle) => void
}

/** The shape a style starts with: itself, or the first shape of the `morph` sequence. */
export function firstShape(style: ParticleStyle, sequence: ShapeStyle[]): ShapeStyle {
  return style === 'morph' ? (sequence[0] ?? 'sphere') : style
}

const MOTION_KEYS = ['radial', 'flow', 'wave', 'swirl', 'breath', 'spin', 'tilt'] as const

function blendMotion(out: StyleMotion, from: StyleMotion, to: StyleMotion, t: number) {
  for (const key of MOTION_KEYS) out[key] = lerp(from[key], to[key], t)
}

export function useParticleAnimation(options: ParticleAnimationOptions) {
  const { timing, motion } = options
  let sequence: ShapeStyle[] = options.sequence.length ? [...options.sequence] : ['sphere']
  let cycling = options.style === 'morph'
  let current: ShapeStyle = firstShape(options.style, sequence)
  let target: ShapeStyle | null = null
  let queued: ShapeStyle | null = null
  let slot: 0 | 1 = 0 // the buffer slot that holds `current`
  let progress = 0
  let held = 0
  let prepared = false
  let introElapsed = 0

  const frame: AnimationFrame = { morph: 0, scatter: 0, intro: 0, motion: { ...motion[current] } }

  const nextInSequence = (): ShapeStyle => sequence[(sequence.indexOf(current) + 1) % sequence.length]!

  function begin(style: ShapeStyle) {
    target = style
    progress = 0
    options.upload(slot === 0 ? 1 : 0, style)
  }

  function finish() {
    if (target === null) return
    current = target
    target = null
    slot = slot === 0 ? 1 : 0
    frame.morph = slot
    Object.assign(frame.motion, motion[current])
  }

  /** Changes the style. A transition already running finishes first. */
  function setStyle(style: ParticleStyle, nextSequence: ShapeStyle[] = sequence) {
    sequence = nextSequence.length ? [...nextSequence] : ['sphere']
    cycling = style === 'morph'
    if (style === 'morph') {
      // Carry on from the shape on show; the cycle moves on after a hold.
      queued = null
      return
    }
    if (target !== null) queued = style
    else if (style !== current) begin(style)
  }

  function update(dt: number): AnimationFrame {
    introElapsed += dt

    if (target === null) {
      if (queued !== null) {
        const next = queued
        queued = null
        if (next !== current) begin(next)
      } else if (cycling && (sequence.length > 1 || sequence[0] !== current)) {
        held += dt
        if (!prepared && held >= timing.hold * 0.4) {
          prepared = true
          options.prepare?.(nextInSequence())
        }
        if (held >= timing.hold) {
          held = 0
          prepared = false
          begin(nextInSequence())
        }
      }
    }

    let scatter = 0
    if (target !== null) {
      progress = timing.transition > 0 ? Math.min(1, progress + dt / timing.transition) : 1
      const eased = easeInOutCubic(progress)
      frame.morph = slot === 0 ? eased : 1 - eased
      scatter = Math.sin(Math.PI * progress) * timing.scatter
      blendMotion(frame.motion, motion[current], motion[target], eased)
      if (progress >= 1) finish()
    } else {
      frame.morph = slot
    }

    // Opening: particles fade in over the first part and gather from a wide spread.
    const intro = timing.intro > 0 ? clamp(introElapsed / timing.intro, 0, 1) : 1
    frame.intro = easeOutCubic(Math.min(1, intro * 1.6))
    frame.scatter = scatter + (1 - easeOutCubic(intro)) * timing.introScatter
    return frame
  }

  /** Skips the opening and any running transition: the shape shows fully formed. */
  function settle() {
    introElapsed = timing.intro
    held = 0
    finish()
  }

  return {
    update,
    setStyle,
    settle,
    get current() { return current },
    get transitioning() { return target !== null },
  }
}
