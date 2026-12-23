// Interaction controller for the particle background: follows the mouse or a finger over the
// canvas. It only listens (passive listeners on window), so the canvas itself takes no pointer
// events and never gets in the way of links, buttons or scrolling.
import type { PointerValues } from '../../types/particle.types'
import { damp } from '../../utils/particles/math'

export function useParticleInteraction(target: HTMLElement, options: { smoothing: number }) {
  const values: PointerValues = { x: 0, y: 0, strength: 0, parallaxX: 0, parallaxY: 0 }
  let clientX = 0
  let clientY = 0
  let active = false

  const onPointer = (event: PointerEvent) => {
    clientX = event.clientX
    clientY = event.clientY
    active = true
  }
  const onTouch = (event: TouchEvent) => {
    const touch = event.touches[0]
    if (!touch) return
    clientX = touch.clientX
    clientY = touch.clientY
    active = true
  }
  // A lifted finger lets the particles settle back; a mouse stays in effect until it leaves.
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') active = false
  }
  const onLeave = () => {
    active = false
  }
  const onMouseOut = (event: MouseEvent) => {
    if (!event.relatedTarget) active = false // left the window
  }

  window.addEventListener('pointermove', onPointer, { passive: true })
  window.addEventListener('pointerdown', onPointer, { passive: true })
  window.addEventListener('pointerup', onPointerUp, { passive: true })
  window.addEventListener('touchmove', onTouch, { passive: true })
  window.addEventListener('touchend', onLeave, { passive: true })
  window.addEventListener('blur', onLeave)
  document.addEventListener('mouseout', onMouseOut)

  /** Smooths the pointer toward its latest position; call once per frame. */
  function update(dt: number): PointerValues {
    const rect = target.getBoundingClientRect()
    const inside = active && rect.width > 0 && rect.height > 0
      && clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
    const k = options.smoothing
    if (inside) {
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1
      const ny = 1 - ((clientY - rect.top) / rect.height) * 2
      // Coming back after being away: start at the pointer instead of sweeping across.
      const jump = values.strength < 0.02
      values.x = jump ? nx : damp(values.x, nx, k * 2, dt)
      values.y = jump ? ny : damp(values.y, ny, k * 2, dt)
      values.parallaxX = damp(values.parallaxX, nx, k * 0.4, dt)
      values.parallaxY = damp(values.parallaxY, ny, k * 0.4, dt)
    } else {
      values.parallaxX = damp(values.parallaxX, 0, k * 0.3, dt)
      values.parallaxY = damp(values.parallaxY, 0, k * 0.3, dt)
    }
    values.strength = damp(values.strength, inside ? 1 : 0, inside ? k : k * 0.5, dt)
    return values
  }

  function dispose() {
    window.removeEventListener('pointermove', onPointer)
    window.removeEventListener('pointerdown', onPointer)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('touchmove', onTouch)
    window.removeEventListener('touchend', onLeave)
    window.removeEventListener('blur', onLeave)
    document.removeEventListener('mouseout', onMouseOut)
  }

  return { values, update, dispose }
}
