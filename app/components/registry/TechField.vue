<template>
  <!-- Blueprint backdrop (decoration): grid, "+" marks, pointer crosshair, signal streaks, rulers. -->
  <canvas ref="canvas" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * Draws on its own canvas, in the colors of its own element (so a `.dark` hero gets the dark
 * set whatever the page theme is):
 *   - a 24px grid with a major line every 4 cells and a "+" where major lines cross (30% strength)
 *   - marks within 150px of the pointer brighten; dashed crosshairs and an "X 0000 · Y 0000" readout follow it
 *   - short streaks run along the major lines, and cells on those lines flash briefly
 *   - numbered rulers down both sides and along the top (`:rulers="false"` leaves them out, for a
 *     layout that draws its own, like the docs site)
 * About 30fps, only while on screen and while the tab is visible; still under reduced motion.
 * The pointer is tracked over the parent element; outside the canvas it counts as gone.
 */
const props = withDefaults(defineProps<{ rulers?: boolean }>(), { rulers: true })

const CELL = 24
const MAJOR = CELL * 4
const REACH = 150
const FRAME_MS = 1000 / 30

const canvas = ref<HTMLCanvasElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let dpr = 1
let ink = '160 168 177'
let line = '39 45 52'
let accent = '54 211 153'
let pointer: { x: number; y: number } | null = null
let raf = 0
let last = 0
let visible = false
let still = false

interface Streak { horizontal: boolean; at: number; pos: number; speed: number; length: number }
interface Flash { x: number; y: number; born: number }
let streaks: Streak[] = []
let flashes: Flash[] = []

const rgba = (rgb: string, a: number) => `rgb(${rgb} / ${a})`

const readColors = () => {
  if (!canvas.value) return
  const style = getComputedStyle(canvas.value)
  ink = style.getPropertyValue('--muted-rgb').trim() || ink
  line = style.getPropertyValue('--border-rgb').trim() || line
  accent = style.getPropertyValue('--accent-rgb').trim() || accent
}

const resize = () => {
  const el = canvas.value
  if (!el || !ctx) return
  dpr = Math.min(2, window.devicePixelRatio || 1)
  width = el.clientWidth
  height = el.clientHeight
  el.width = Math.round(width * dpr)
  el.height = Math.round(height * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  draw(performance.now())
}

const newStreak = (): Streak => {
  const horizontal = Math.random() < 0.5
  const lines = Math.max(1, Math.floor((horizontal ? height : width) / MAJOR))
  const at = (1 + Math.floor(Math.random() * lines)) * MAJOR
  return { horizontal, at, pos: -80, speed: 1.2 + Math.random() * 1.6, length: 60 + Math.random() * 80 }
}

const draw = (now: number) => {
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)

  // Minor grid
  ctx.beginPath()
  for (let x = CELL; x < width; x += CELL) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height) }
  for (let y = CELL; y < height; y += CELL) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5) }
  ctx.strokeStyle = rgba(line, 0.35)
  ctx.lineWidth = 1
  ctx.stroke()

  // Major grid
  ctx.beginPath()
  for (let x = MAJOR; x < width; x += MAJOR) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height) }
  for (let y = MAJOR; y < height; y += MAJOR) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5) }
  ctx.strokeStyle = rgba(line, 0.8)
  ctx.stroke()

  // Flashing cells on the major lines
  flashes = flashes.filter(f => now - f.born < 900)
  for (const f of flashes) {
    const t = (now - f.born) / 900
    ctx.fillStyle = rgba(ink, 0.12 * (1 - t))
    ctx.fillRect(f.x + 1, f.y + 1, CELL - 1, CELL - 1)
  }

  // Streaks along the major lines
  for (const s of streaks) {
    const head = s.pos
    const tail = head - s.length
    const grad = s.horizontal
      ? ctx.createLinearGradient(tail, 0, head, 0)
      : ctx.createLinearGradient(0, tail, 0, head)
    grad.addColorStop(0, rgba(ink, 0))
    grad.addColorStop(1, rgba(ink, 0.55))
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.5
    ctx.beginPath()
    if (s.horizontal) { ctx.moveTo(tail, s.at + 0.5); ctx.lineTo(head, s.at + 0.5) }
    else { ctx.moveTo(s.at + 0.5, tail); ctx.lineTo(s.at + 0.5, head) }
    ctx.stroke()
  }

  // "+" marks where major lines cross; brighter near the pointer
  ctx.lineWidth = 1
  for (let x = MAJOR; x < width; x += MAJOR) {
    for (let y = MAJOR; y < height; y += MAJOR) {
      let a = 0.3
      if (pointer) {
        const d = Math.hypot(x - pointer.x, y - pointer.y)
        if (d < REACH) a += 0.6 * (1 - d / REACH)
      }
      ctx.strokeStyle = rgba(ink, a)
      ctx.beginPath()
      ctx.moveTo(x - 4, y + 0.5); ctx.lineTo(x + 5, y + 0.5)
      ctx.moveTo(x + 0.5, y - 4); ctx.lineTo(x + 0.5, y + 5)
      ctx.stroke()
    }
  }

  // Rulers: a tick every 24px, a longer one with a 4-digit label every 96px
  if (props.rulers) {
    ctx.fillStyle = rgba(ink, 0.45)
    ctx.strokeStyle = rgba(ink, 0.3)
    ctx.font = '9px "JetBrains Mono", ui-monospace, monospace'
    ctx.beginPath()
    for (let y = CELL; y < height; y += CELL) {
      const long = y % MAJOR === 0
      ctx.moveTo(0, y + 0.5); ctx.lineTo(long ? 12 : 6, y + 0.5)
      ctx.moveTo(width, y + 0.5); ctx.lineTo(width - (long ? 12 : 6), y + 0.5)
    }
    for (let x = CELL; x < width; x += CELL) {
      const long = x % MAJOR === 0
      ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, long ? 12 : 6)
    }
    ctx.stroke()
    if (width >= 768) {
      ctx.textBaseline = 'middle'
      for (let y = MAJOR; y < height - 8; y += MAJOR) {
        const label = String(y).padStart(4, '0')
        ctx.textAlign = 'left'; ctx.fillText(label, 15, y)
        ctx.textAlign = 'right'; ctx.fillText(label, width - 15, y)
      }
      ctx.textBaseline = 'top'
      ctx.textAlign = 'center'
      for (let x = MAJOR; x < width - 24; x += MAJOR) ctx.fillText(String(x).padStart(4, '0'), x, 15)
    }
  }

  // Crosshair and readout
  if (pointer) {
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = rgba(ink, 0.35)
    ctx.beginPath()
    ctx.moveTo(0, pointer.y + 0.5); ctx.lineTo(width, pointer.y + 0.5)
    ctx.moveTo(pointer.x + 0.5, 0); ctx.lineTo(pointer.x + 0.5, height)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = rgba(accent, 0.9)
    ctx.fillRect(pointer.x - 2, pointer.y - 2, 4, 4)
    const text = `X ${String(Math.round(pointer.x)).padStart(4, '0')} · Y ${String(Math.round(pointer.y)).padStart(4, '0')}`
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const tx = Math.min(pointer.x + 10, width - ctx.measureText(text).width - 10)
    const ty = Math.min(pointer.y + 10, height - 20)
    ctx.fillStyle = rgba(ink, 0.8)
    ctx.fillText(text, tx, ty)
  }
}

const step = (now: number) => {
  raf = 0
  if (!visible || document.hidden) return
  raf = requestAnimationFrame(step)
  if (now - last < FRAME_MS) return
  last = now

  if (streaks.length < 4 && Math.random() < 0.04) streaks.push(newStreak())
  for (const s of streaks) s.pos += s.speed * 4
  streaks = streaks.filter(s => s.pos - s.length < (s.horizontal ? width : height))

  if (Math.random() < 0.06) {
    const onRow = Math.random() < 0.5
    const majorX = Math.floor(width / MAJOR)
    const majorY = Math.floor(height / MAJOR)
    if (majorX > 0 && majorY > 0) {
      const x = onRow ? Math.floor(Math.random() * (width / CELL)) * CELL : (1 + Math.floor(Math.random() * majorX)) * MAJOR
      const y = onRow ? (1 + Math.floor(Math.random() * majorY)) * MAJOR : Math.floor(Math.random() * (height / CELL)) * CELL
      flashes.push({ x: onRow ? x : x - (Math.random() < 0.5 ? CELL : 0), y: onRow ? y - (Math.random() < 0.5 ? CELL : 0) : y, born: now })
    }
  }
  draw(now)
}

const start = () => {
  if (still || raf || !visible || document.hidden) return
  raf = requestAnimationFrame(step)
}

const host = () => canvas.value?.parentElement ?? null
const onMove = (e: PointerEvent) => {
  const rect = canvas.value?.getBoundingClientRect()
  if (!rect) return
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top
  // The parent can be bigger than the canvas (the docs layout draws it over the top of the page only).
  pointer = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height ? { x, y } : null
  if (still) draw(performance.now())
}
const onLeave = () => {
  pointer = null
  if (still) draw(performance.now())
}
const onVisibility = () => start()

let resizeObserver: ResizeObserver | null = null
let viewObserver: IntersectionObserver | null = null
let themeObserver: MutationObserver | null = null

onMounted(() => {
  const el = canvas.value
  if (!el) return
  ctx = el.getContext('2d')
  still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  readColors()
  resize()

  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(el)
  viewObserver = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    start()
  })
  viewObserver.observe(el)
  // Re-tint when the theme changes.
  themeObserver = new MutationObserver(() => { readColors(); draw(performance.now()) })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  host()?.addEventListener('pointermove', onMove)
  host()?.addEventListener('pointerleave', onLeave)
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  resizeObserver?.disconnect()
  viewObserver?.disconnect()
  themeObserver?.disconnect()
  host()?.removeEventListener('pointermove', onMove)
  host()?.removeEventListener('pointerleave', onLeave)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>
