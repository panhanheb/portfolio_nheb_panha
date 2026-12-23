// Drag and pointer controller for the particle globe. Dragging (mouse, pen or finger) turns the
// globe so the surface follows the pointer, and a flick keeps it spinning with inertia. Hovering
// with a mouse leans the globe toward the pointer and moves the camera a little.
//
// The element should have `touch-action: pan-y`: a vertical swipe still scrolls the page (the
// browser then cancels the drag), a sideways one turns the globe.
import type { GlobeControlFrame } from '../../types/globe.types'
import { globeControls } from '../../config/globe.config'
import { clamp, damp } from '../../utils/particles/math'

export interface GlobeControlOptions {
  /** Whether a drag may start now. */
  draggable: () => boolean
  /** Whether hovering leans the globe and moves the camera. */
  following: () => boolean
  /** The globe's outline radius in CSS pixels. */
  radiusPx: () => number
  onGrab?: () => void
  onRelease?: () => void
  /** Each drag move, for a caller that only draws on demand. */
  onMove?: () => void
  settings?: typeof globeControls
}

/** Above this, a flick is clamped (radians per second). */
const MAX_SPIN = 7
/** A drag released after the pointer rested this long has no inertia (milliseconds). */
const REST_MS = 90

export function useGlobeControls(target: HTMLElement, options: GlobeControlOptions) {
  const settings = options.settings ?? globeControls
  const out: GlobeControlFrame = { yaw: 0, pitch: 0, followYaw: 0, followPitch: 0, parallaxX: 0, parallaxY: 0, dragging: false }
  let pointerId = -1
  let lastX = 0
  let lastY = 0
  let lastTime = 0
  let velocityYaw = 0
  let velocityPitch = 0
  let pendingYaw = 0
  let pitch = 0
  let hoverX = 0
  let hoverY = 0
  let hovering = false

  const toRadians = (pixels: number) => (pixels / Math.max(40, options.radiusPx())) * settings.dragSpeed

  function hover(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    const rect = target.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    hoverX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1)
    hoverY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1)
    hovering = true
  }

  const onDown = (event: PointerEvent) => {
    if (out.dragging || !options.draggable()) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerId = event.pointerId
    target.setPointerCapture?.(pointerId)
    out.dragging = true
    lastX = event.clientX
    lastY = event.clientY
    lastTime = event.timeStamp
    velocityYaw = 0
    velocityPitch = 0
    target.dataset.dragging = ''
    options.onGrab?.()
  }

  const onMove = (event: PointerEvent) => {
    hover(event)
    if (!out.dragging || event.pointerId !== pointerId) return
    const yaw = toRadians(event.clientX - lastX)
    const lean = toRadians(event.clientY - lastY)
    pendingYaw += yaw
    pitch = clamp(pitch + lean, -settings.maxPitch, settings.maxPitch)
    // The spin speed for a flick: recent moves count most.
    const seconds = Math.max(0.004, (event.timeStamp - lastTime) / 1000)
    velocityYaw = velocityYaw * 0.35 + (yaw / seconds) * 0.65
    velocityPitch = velocityPitch * 0.35 + (lean / seconds) * 0.65
    lastX = event.clientX
    lastY = event.clientY
    lastTime = event.timeStamp
    options.onMove?.()
  }

  const onUp = (event: PointerEvent) => {
    if (!out.dragging || event.pointerId !== pointerId) return
    out.dragging = false
    if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId)
    pointerId = -1
    delete target.dataset.dragging
    // A finger that stopped before lifting leaves the globe where it is.
    if (event.type === 'pointercancel' || event.timeStamp - lastTime > REST_MS) {
      velocityYaw = 0
      velocityPitch = 0
    }
    velocityYaw = clamp(velocityYaw, -MAX_SPIN, MAX_SPIN)
    velocityPitch = clamp(velocityPitch, -MAX_SPIN, MAX_SPIN)
    options.onRelease?.()
  }

  const onLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') hovering = false
  }

  target.addEventListener('pointerdown', onDown)
  target.addEventListener('pointermove', onMove, { passive: true })
  target.addEventListener('pointerup', onUp)
  target.addEventListener('pointercancel', onUp)
  target.addEventListener('lostpointercapture', onUp as EventListener)
  target.addEventListener('pointerleave', onLeave, { passive: true })

  /** Call once per frame. `yaw` in the result is the turn since the last call. */
  function update(dt: number): GlobeControlFrame {
    if (!out.dragging && (velocityYaw || velocityPitch)) {
      pendingYaw += velocityYaw * dt
      pitch = clamp(pitch + velocityPitch * dt, -settings.maxPitch, settings.maxPitch)
      const decay = Math.exp(-settings.friction * dt)
      velocityYaw = Math.abs(velocityYaw * decay) < 1e-3 ? 0 : velocityYaw * decay
      velocityPitch = Math.abs(velocityPitch * decay) < 1e-3 ? 0 : velocityPitch * decay
    }
    const follow = hovering && !out.dragging && options.following()
    const k = settings.smoothing
    out.followYaw = damp(out.followYaw, follow ? hoverX * settings.followYaw : 0, k, dt)
    out.followPitch = damp(out.followPitch, follow ? hoverY * settings.followPitch : 0, k, dt)
    out.parallaxX = damp(out.parallaxX, follow ? hoverX : 0, k, dt)
    out.parallaxY = damp(out.parallaxY, follow ? hoverY : 0, k, dt)
    out.yaw = pendingYaw
    out.pitch = pitch
    pendingYaw = 0
    return out
  }

  return {
    update,
    /** Scales the lean from dragging, e.g. 0 once the globe has eased back upright. */
    scalePitch(factor: number) {
      pitch *= factor
      if (factor === 0) velocityPitch = 0
    },
    /** Drops any spin left from a flick. */
    stopInertia() {
      velocityYaw = 0
      velocityPitch = 0
    },
    get dragging() { return out.dragging },
    get spinning() { return velocityYaw !== 0 || velocityPitch !== 0 },
    dispose() {
      target.removeEventListener('pointerdown', onDown)
      target.removeEventListener('pointermove', onMove)
      target.removeEventListener('pointerup', onUp)
      target.removeEventListener('pointercancel', onUp)
      target.removeEventListener('lostpointercapture', onUp as EventListener)
      target.removeEventListener('pointerleave', onLeave)
      if (pointerId >= 0 && target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId)
      delete target.dataset.dragging
    },
  }
}
