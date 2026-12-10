<template>
  <!--
    Interactive blueprint layer, drawn on top of the static CSS grid (.hero-backdrop in main.css).
    The CSS grid stays the base, so the hero looks right before this mounts and if it never does.
    It reacts to the pointer anywhere over its parent element, so place it directly inside the hero.
  -->
  <div
    ref="root"
    aria-hidden="true"
    class="hero-grid pointer-events-none absolute inset-0 -z-10"
    :class="{ 'is-ready': ready }"
  >
    <canvas ref="baseCanvas" class="absolute inset-0 h-full w-full"></canvas>
    <canvas ref="liveCanvas" class="absolute inset-0 h-full w-full"></canvas>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'

/**
 * What it draws:
 *  - base layer (drawn once, again on resize or theme change): a small `+` on every grid
 *    crossing and a slightly stronger line every MAJOR cells, faded out like the CSS grid;
 *  - live layer (~30fps): marks within REACH px of a mouse or pen brighten to the accent
 *    (they don't move or grow), dashed crosshair lines and an `X 0000 · Y 0000` readout
 *    follow the pointer, and short accent streaks run along the grid lines.
 *
 * The live layer runs only while the hero is on screen and the tab is visible.
 * With reduced motion only the base layer is drawn.
 */

const CELL = 56 // same cell as the CSS grid, so the marks sit on its crossings
const MAJOR = 4 // a stronger line every 4 cells
const REACH = 150 // px around the pointer where marks brighten
const CROSS_FADE = 360 // px over which the crosshair lines fade out from the pointer
const FRAME_MS = 1000 / 30
const MAX_STREAKS = 3

const root = ref<HTMLDivElement | null>(null)
const baseCanvas = ref<HTMLCanvasElement | null>(null)
const liveCanvas = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)

type Streak = {
  horizontal: boolean
  line: number // y of a horizontal line, x of a vertical one
  pos: number // head position along the line
  end: number
  dir: 1 | -1
  speed: number // px/s
  len: number // px
}

let cleanup: (() => void) | null = null

onMounted(() => {
  const wrap = root.value
  const base = baseCanvas.value
  const live = liveCanvas.value
  const hero = wrap?.parentElement
  const bctx = base?.getContext('2d')
  const lctx = live?.getContext('2d')
  if (!wrap || !base || !live || !hero || !bctx || !lctx) return

  let w = 0
  let h = 0
  let dpr = 1

  // ---- Theme colors (RGB channels from the CSS variables in main.css) ----
  let border = ''
  let muted = ''
  let accent = ''
  let bg = ''
  const channels = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/[\s,]+/).join(',')
  const rgba = (c: string, a: number) => `rgba(${c},${a.toFixed(3)})`
  const readColors = () => {
    border = channels('--border-rgb')
    muted = channels('--muted-rgb')
    accent = channels('--accent-rgb')
    bg = channels('--bg-rgb')
  }

  // The CSS grid's mask as a function, so live marks and streaks fade the same way:
  // radial-gradient(ellipse 75% 65% at 50% 0%, #000 35%, transparent 80%)
  const fade = (x: number, y: number) => {
    const d = Math.hypot((x - w / 2) / (w * 0.75), y / (h * 0.65))
    return d <= 0.35 ? 1 : d >= 0.8 ? 0 : (0.8 - d) / 0.45
  }

  // A 7px `+` centred on the crossing at (x, y), on pixel centres so it stays crisp.
  const plus = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.moveTo(x - 3, y + 0.5)
    ctx.lineTo(x + 4, y + 0.5)
    ctx.moveTo(x + 0.5, y - 3)
    ctx.lineTo(x + 0.5, y + 4)
  }

  // ---- Base layer ----
  const drawBase = () => {
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    bctx.clearRect(0, 0, w, h)
    if (!w || !h) return
    bctx.lineWidth = 1

    bctx.strokeStyle = rgba(border, 0.9)
    bctx.beginPath()
    for (let x = MAJOR * CELL; x < w; x += MAJOR * CELL) {
      bctx.moveTo(x + 0.5, 0)
      bctx.lineTo(x + 0.5, h)
    }
    for (let y = MAJOR * CELL; y < h; y += MAJOR * CELL) {
      bctx.moveTo(0, y + 0.5)
      bctx.lineTo(w, y + 0.5)
    }
    bctx.stroke()

    bctx.strokeStyle = rgba(muted, 0.3)
    bctx.beginPath()
    for (let x = 0; x <= w; x += CELL) {
      for (let y = 0; y <= h; y += CELL) plus(bctx, x, y)
    }
    bctx.stroke()

    // Fade out exactly like the CSS grid underneath.
    bctx.globalCompositeOperation = 'destination-in'
    bctx.translate(w / 2, 0)
    bctx.scale(w * 0.75, h * 0.65)
    const mask = bctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    mask.addColorStop(0.35, '#000')
    mask.addColorStop(0.8, 'rgba(0,0,0,0)')
    bctx.fillStyle = mask
    bctx.fillRect(-2, -2, 4, 4)
    bctx.globalCompositeOperation = 'source-over'
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // ---- Live layer ----
  const streaks: Streak[] = []
  let nextSpawn = 0

  const spawn = () => {
    if (streaks.length >= MAX_STREAKS) return
    const horizontal = Math.random() < 0.5
    const lines: number[] = []
    if (horizontal) {
      for (let y = CELL; y < h; y += CELL) if (fade(w / 2, y) > 0.3) lines.push(y)
    } else {
      for (let x = CELL; x < w; x += CELL) if (fade(x, 0) > 0.3) lines.push(x)
    }
    if (!lines.length) return
    const line = lines[Math.floor(Math.random() * lines.length)]!

    // Run only across the part of the line that is visible through the fade.
    let from: number
    let to: number
    if (horizontal) {
      const half = w * 0.75 * Math.sqrt(Math.max(0, 0.64 - (line / (h * 0.65)) ** 2))
      from = Math.max(0, w / 2 - half)
      to = Math.min(w, w / 2 + half)
    } else {
      from = 0
      to = Math.min(h, h * 0.65 * Math.sqrt(Math.max(0, 0.64 - ((line - w / 2) / (w * 0.75)) ** 2)))
    }
    if (to - from < 120) return

    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1
    streaks.push({
      horizontal,
      line,
      pos: dir > 0 ? from : to,
      end: dir > 0 ? to : from,
      dir,
      speed: 170 + Math.random() * 110,
      len: 70 + Math.random() * 60
    })
  }

  const drawStreaks = (dt: number) => {
    lctx.lineWidth = 1
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i]!
      s.pos += s.dir * s.speed * dt
      if ((s.pos - s.end) * s.dir > s.len) {
        streaks.splice(i, 1)
        continue
      }
      const tail = s.pos - s.dir * s.len
      const mid = (s.pos + tail) / 2
      const a = 0.8 * (s.horizontal ? fade(mid, s.line) : fade(s.line, mid))
      if (a < 0.01) continue

      const [hx, hy, tx, ty] = s.horizontal
        ? [s.pos, s.line + 0.5, tail, s.line + 0.5]
        : [s.line + 0.5, s.pos, s.line + 0.5, tail]
      const g = lctx.createLinearGradient(tx, ty, hx, hy)
      g.addColorStop(0, rgba(accent, 0))
      g.addColorStop(1, rgba(accent, a))
      lctx.strokeStyle = g
      lctx.beginPath()
      lctx.moveTo(tx, ty)
      lctx.lineTo(hx, hy)
      lctx.stroke()
      lctx.fillStyle = rgba(accent, a)
      lctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3)
    }
  }

  // Pointer: latest client position, plus a smoothed position in hero coordinates.
  let clientX = 0
  let clientY = 0
  let pointerIn = false
  let hover = 0 // 0..1, eases in and out so the crosshair fades
  let px = 0
  let py = 0
  let tracking = false

  const pad = (v: number) => String(Math.max(0, Math.round(v))).padStart(4, '0')

  const drawPointer = () => {
    // Marks near the pointer brighten to the accent.
    lctx.lineWidth = 1
    const i0 = Math.max(0, Math.ceil((px - REACH) / CELL))
    const i1 = Math.floor((px + REACH) / CELL)
    const j0 = Math.max(0, Math.ceil((py - REACH) / CELL))
    const j1 = Math.floor((py + REACH) / CELL)
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const gx = i * CELL
        const gy = j * CELL
        const t = 1 - Math.hypot(gx - px, gy - py) / REACH
        if (t <= 0) continue
        const glow = t * (2 - t) // ease-out: bright near the pointer, soft at the edge of REACH
        lctx.strokeStyle = rgba(accent, 0.95 * hover * glow * (0.35 + 0.65 * fade(gx, gy)))
        lctx.beginPath()
        plus(lctx, gx, gy)
        lctx.stroke()
      }
    }

    // Dashed crosshair, fading out with distance from the pointer. The lines span the whole
    // hero so the dash pattern stays put instead of crawling as the pointer moves.
    const cx = Math.round(px) + 0.5
    const cy = Math.round(py) + 0.5
    const strength = 0.5 * hover
    lctx.setLineDash([3, 5])
    const gh = lctx.createLinearGradient(px - CROSS_FADE, 0, px + CROSS_FADE, 0)
    gh.addColorStop(0, rgba(muted, 0))
    gh.addColorStop(0.5, rgba(muted, strength))
    gh.addColorStop(1, rgba(muted, 0))
    lctx.strokeStyle = gh
    lctx.beginPath()
    lctx.moveTo(0, cy)
    lctx.lineTo(w, cy)
    lctx.stroke()
    const gv = lctx.createLinearGradient(0, py - CROSS_FADE, 0, py + CROSS_FADE)
    gv.addColorStop(0, rgba(muted, 0))
    gv.addColorStop(0.5, rgba(muted, strength))
    gv.addColorStop(1, rgba(muted, 0))
    lctx.strokeStyle = gv
    lctx.beginPath()
    lctx.moveTo(cx, 0)
    lctx.lineTo(cx, h)
    lctx.stroke()
    lctx.setLineDash([])

    // Readout, flipped to the other side of the pointer near the right and bottom edges.
    const label = `X ${pad(px)} · Y ${pad(py)}`
    lctx.font = '500 10px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'
    const boxW = Math.ceil(lctx.measureText(label).width) + 12
    const boxH = 20
    let lx = Math.round(px) + 14
    let ly = Math.round(py) + 14
    if (lx + boxW > w - 4) lx = Math.round(px) - 14 - boxW
    if (ly + boxH > h - 4) ly = Math.round(py) - 14 - boxH
    lctx.fillStyle = rgba(bg, 0.85 * hover)
    lctx.fillRect(lx, ly, boxW, boxH)
    lctx.strokeStyle = rgba(border, hover)
    lctx.strokeRect(lx + 0.5, ly + 0.5, boxW - 1, boxH - 1)
    lctx.fillStyle = rgba(muted, hover)
    lctx.textBaseline = 'middle'
    lctx.fillText(label, lx + 6, ly + boxH / 2 + 0.5)
  }

  const frame = (now: number, dt: number) => {
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    lctx.clearRect(0, 0, w, h)
    if (!w || !h) return

    if (now >= nextSpawn) {
      spawn()
      nextSpawn = now + 900 + Math.random() * 1100
    }
    drawStreaks(dt)

    hover += ((pointerIn ? 1 : 0) - hover) * 0.22
    if (hover < 0.01) {
      tracking = false
      return
    }
    // Measured every frame, so the crosshair stays under the cursor while the page scrolls.
    const r = wrap.getBoundingClientRect()
    const x = clientX - r.left
    const y = clientY - r.top
    if (tracking) {
      px += (x - px) * 0.45
      py += (y - py) * 0.45
    } else {
      px = x
      py = y
      tracking = true
    }
    drawPointer()
  }

  // ---- Run only while useful ----
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let inView = false
  let raf = 0
  let last = 0

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    if (now - last < FRAME_MS - 1) return
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    frame(now, dt)
  }

  const sync = () => {
    const run = inView && !document.hidden && !reduced.matches
    if (run && !raf) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    } else if (!run && raf) {
      cancelAnimationFrame(raf)
      raf = 0
      streaks.length = 0
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      lctx.clearRect(0, 0, w, h)
    }
  }

  const resize = () => {
    w = wrap.clientWidth
    h = wrap.clientHeight
    dpr = Math.min(2, window.devicePixelRatio || 1)
    for (const c of [base, live]) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    streaks.length = 0
    drawBase()
    ready.value = true
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    clientX = e.clientX
    clientY = e.clientY
    pointerIn = true
  }
  const onLeave = () => {
    pointerIn = false
  }

  readColors()
  const ro = new ResizeObserver(resize)
  ro.observe(wrap)
  // Re-tint when the theme toggle flips `.dark` on <html>.
  const mo = new MutationObserver(() => {
    readColors()
    drawBase()
  })
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const io = new IntersectionObserver(([entry]) => {
    inView = !!entry?.isIntersecting
    sync()
  })
  io.observe(wrap)
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  hero.addEventListener('pointermove', onMove, { passive: true })
  hero.addEventListener('pointerleave', onLeave)

  cleanup = () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    mo.disconnect()
    io.disconnect()
    document.removeEventListener('visibilitychange', sync)
    reduced.removeEventListener('change', sync)
    hero.removeEventListener('pointermove', onMove)
    hero.removeEventListener('pointerleave', onLeave)
  }
})

onBeforeUnmount(() => cleanup?.())
</script>

<style scoped>
.hero-grid {
  opacity: 0;
  transition: opacity 0.8s ease 0.3s;
}
.hero-grid.is-ready {
  opacity: 1;
}
</style>
