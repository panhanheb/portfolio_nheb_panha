<template>
  <!-- Chat assistant (cut-out character, no background) that turns to look at the cursor.
       Fills its parent, so size it with the wrapper (h-10 w-10, h-16 w-16, ...). -->
  <span ref="rootEl" class="pa" :class="{ 'has-float': float, 'is-on-dark': onDark }">
    <span ref="tiltEl" class="pa-tilt">
      <span ref="turnEl" class="pa-turn">
        <!-- Transparent images, so only the active view is shown (front included).
             The turn animates the wrapper, not the <img>: an animated <img> gets
             scaled on the GPU without smoothing and looks jagged mid-turn. -->
        <span
          v-for="name in allViews"
          :key="name"
          :ref="(el) => setPic(name, el)"
          class="pa-pic"
          :class="{ 'is-active': view === name }"
        >
          <img
            :ref="(el) => setImg(name, el)"
            :src="views[name]"
            :alt="name === 'front' ? alt : ''"
            :aria-hidden="name === 'front' && alt ? undefined : 'true'"
            class="pa-img"
            width="320"
            height="320"
            decoding="async"
            :fetchpriority="name === 'front' ? 'auto' : 'low'"
            draggable="false"
          />
        </span>
      </span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'

/* ---------------------------------------------------------------------------
 * Turnaround images
 *
 * Every image in app/assets/chatbot/ named after a view is picked up at build
 * time (.jpg/.png/.webp): front, left, right, up, down, and the diagonals
 * up-left, up-right, down-left, down-right ("top"/"bottom" work too). "left"
 * means looking toward the left side of the screen. Use square images with the
 * same framing as the front view. Missing views are fine: a diagonal falls back
 * to the nearest straight view, and with no picture at all the front picture
 * just leans toward the cursor.
 * ------------------------------------------------------------------------- */
// The turned views clockwise from "right", 45° apart (screen angles, y points down).
const DIRECTIONS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'] as const
type Turned = typeof DIRECTIONS[number]
type View = 'front' | Turned

const files = import.meta.glob<string>('../assets/chatbot/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' })
const ALIASES: Record<string, View> = { top: 'up', bottom: 'down', 'top-left': 'up-left', 'top-right': 'up-right', 'bottom-left': 'down-left', 'bottom-right': 'down-right' }
const views: Partial<Record<View, string>> = {}
for (const [path, url] of Object.entries(files)) {
  const base = path.split('/').pop()!.replace(/\.\w+$/, '').toLowerCase()
  const name = ALIASES[base] ?? ([...DIRECTIONS, 'front'] as string[]).find((v) => v === base) as View | undefined
  if (name) views[name] = url
}
const turnedViews = DIRECTIONS.filter((v) => views[v])
const allViews: View[] = views.front ? ['front', ...turnedViews] : turnedViews

withDefaults(defineProps<{
  /** Alt text; empty when a visible name sits next to the avatar. */
  alt?: string
  /** Gentle float, for the big chat button. */
  float?: boolean
  /** Sits on a dark surface even in light theme (adds the light rim around the hair). */
  onDark?: boolean
}>(), { alt: '', float: false, onDark: false })

/* ---------------------------------------------------------------------------
 * Look at the cursor
 *
 * Runs every animation frame while moving, so it writes transforms straight onto
 * the elements instead of updating Vue state. Only `view` is reactive, and it
 * changes just when the picture switches.
 * ------------------------------------------------------------------------- */
const rootEl = ref<HTMLElement | null>(null)
const tiltEl = ref<HTMLElement | null>(null)
const turnEl = ref<HTMLElement | null>(null)
const view = ref<View>('front')

// Each view's <img> and its wrapper, and which images have finished decoding. Only
// decoded views are used, so the first turn to a new picture never flashes blank.
const imgEls: Partial<Record<View, HTMLImageElement>> = {}
const picEls: Partial<Record<View, HTMLElement>> = {}
const decoded = new Set<View>(['front'])
const setImg = (name: View, el: unknown) => {
  if (el instanceof HTMLImageElement) imgEls[name] = el
}
const setPic = (name: View, el: unknown) => {
  if (el instanceof HTMLElement) picEls[name] = el
}

const look = { x: 0, y: 0 } // gaze, -1..1 on each axis (screen directions)
const vel = { x: 0, y: 0 } // gaze speed, per second
const target = { x: 0, y: 0 }
const pointer = { x: 0, y: 0, fresh: false }
// Extra tilt/shift on top of the picture: full on the front view, half on a turned
// picture (which already shows the turn). Eased, so a switch never jolts.
let depth = 1
let frame = 0
let lastTime = 0
let followingPointer = false
let idleTimer: ReturnType<typeof setTimeout> | undefined
let idleStep = 0

// Critically damped spring: eases in and out, never overshoots (an overshoot could
// flip the picture back and forth).
const STIFFNESS = 70
const DAMPING = 2 * Math.sqrt(STIFFNESS)

// With no mouse (touch screens, or the cursor left the window) it looks around by
// itself, sweeping through the views: [x, y, hold ms].
const IDLE: [number, number, number][] = [
  [0, 0, 2600], [-0.9, 0, 1300], [-0.75, -0.75, 900], [0, -0.9, 1300], [0, 0, 1000],
  [0.9, 0, 1300], [0.75, 0.75, 900], [0, 0.9, 1300], [0, 0, 1000],
  [0.75, -0.75, 1200], [0, 0, 800], [-0.75, 0.75, 1200],
]

const clamp = (v: number) => Math.max(-1, Math.min(1, v))
const f2 = (n: number) => n.toFixed(2)

const SECTOR = Math.PI / 4
const angleOf = (v: Turned) => DIRECTIONS.indexOf(v) * SECTOR
const angleGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % (2 * Math.PI)
  return d > Math.PI ? 2 * Math.PI - d : d
}

/** The direction with a picture closest to `angle` (front if none is within 90°). */
const nearestView = (angle: number): View => {
  let best: View = 'front'
  let bestGap = 2 * SECTOR - 0.01
  for (const v of turnedViews) {
    if (!decoded.has(v)) continue
    const gap = angleGap(angle, angleOf(v))
    if (gap < bestGap) { best = v; bestGap = gap }
  }
  return best
}

/** Pick the picture for the current gaze, with hysteresis so it doesn't flicker. */
const pickView = () => {
  const strength = Math.max(Math.abs(look.x), Math.abs(look.y))
  const current = view.value
  let next: View = current

  if (strength < 0.35) next = 'front'
  else if (current !== 'front' || strength > 0.6) {
    const angle = Math.atan2(look.y, look.x)
    const best = nearestView(angle)
    // Keep the current picture until the gaze is clearly past the halfway angle.
    if (current === 'front' || best === 'front' || angleGap(angle, angleOf(current)) > SECTOR / 2 + 0.14) next = best
  }

  if (next !== current) {
    swap(current, next)
    view.value = next
  }
}

// Screen direction each picture faces, so the cross-fade can slide the way the head turns.
const D = Math.SQRT1_2
const FACING: Record<View, [number, number]> = {
  front: [0, 0], right: [1, 0], 'down-right': [D, D], down: [0, 1], 'down-left': [-D, D],
  left: [-1, 0], 'up-left': [-D, -D], up: [0, -1], 'up-right': [D, -D],
}
const SLIDE = 4 // % of the avatar's size

/** Cross-fade that reads as a turn: the old picture drifts the way the head turns
 *  as it fades, the new one arrives from the other side and settles. Each starts
 *  from its current opacity, so quick back-and-forth turns stay smooth. */
const swap = (from: View, to: View) => {
  const dx = FACING[to][0] - FACING[from][0]
  const dy = FACING[to][1] - FACING[from][1]
  const len = Math.hypot(dx, dy) || 1
  const sx = f2((dx / len) * SLIDE)
  const sy = f2((dy / len) * SLIDE)
  const neg = (v: string) => f2(-parseFloat(v))

  const incoming = picEls[to]
  if (incoming) {
    const opacity = getComputedStyle(incoming).opacity
    incoming.getAnimations().forEach((a) => a.cancel())
    incoming.animate(
      [{ opacity, transform: `translate(${neg(sx)}%, ${neg(sy)}%)` }, { opacity: 1, transform: 'translate(0, 0)' }],
      { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }
  const outgoing = picEls[from]
  if (outgoing) {
    const opacity = getComputedStyle(outgoing).opacity
    outgoing.getAnimations().forEach((a) => a.cancel())
    outgoing.animate(
      [{ opacity, transform: 'translate(0, 0)' }, { opacity: 0, transform: `translate(${sx}%, ${sy}%)` }],
      { duration: 200, delay: 20, easing: 'cubic-bezier(0.2, 0, 0.4, 1)', fill: 'backwards' },
    )
  }
}

/** Write the current pose onto the elements. */
const render = () => {
  const { x, y } = look
  // A flat squash toward the gaze (rotate without perspective). No perspective():
  // Chrome renders a perspective layer at low resolution and it looks pixelated.
  if (tiltEl.value) {
    tiltEl.value.style.transform = `rotateY(${f2(x * 14 * depth)}deg) rotateX(${f2(-y * 12 * depth)}deg)`
  }
  if (turnEl.value) {
    turnEl.value.style.transform = `translate3d(${f2(x * 4 * depth)}%, ${f2(y * 3 * depth)}%, 0)`
  }
}

/** How far the cursor must be (px) for a full turn: 180px, or less when the
 *  screen edge is closer. The chat button sits in the bottom-right corner, so
 *  without this the cursor could never get far enough right or below it. */
const reach = (space: number) => Math.max(40, Math.min(180, space - 8))

// Where the avatar is on screen. Measured a few times a second rather than every
// frame: reading layout right after writing transforms would force a recalculation.
let center = { x: 0, y: 0 }
let measuredAt = -Infinity
const measure = (now: number) => {
  if (!rootEl.value || now - measuredAt < 300) return
  const r = rootEl.value.getBoundingClientRect()
  center = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  measuredAt = now
}
const forgetPosition = () => { measuredAt = -Infinity }

/** Turn the latest mouse position into a gaze target (once per frame). */
const aim = (now: number) => {
  if (!pointer.fresh) return
  pointer.fresh = false
  measure(now)
  const dx = pointer.x - center.x
  const dy = pointer.y - center.y
  target.x = clamp(dx / reach(dx < 0 ? center.x : window.innerWidth - center.x))
  target.y = clamp(dy / reach(dy < 0 ? center.y : window.innerHeight - center.y))
}

const step = (now: number) => {
  // Real elapsed time, so the motion is the same at 60Hz and 120Hz (capped after a stall).
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60
  lastTime = now
  aim(now)
  for (const axis of ['x', 'y'] as const) {
    vel[axis] += (STIFFNESS * (target[axis] - look[axis]) - DAMPING * vel[axis]) * dt
    look[axis] += vel[axis] * dt
  }
  pickView()
  const depthTarget = view.value === 'front' ? 1 : 0.5
  depth += (depthTarget - depth) * (1 - Math.exp(-dt * 7))
  render()

  const settled =
    Math.abs(target.x - look.x) < 0.001 && Math.abs(target.y - look.y) < 0.001 &&
    Math.abs(vel.x) < 0.005 && Math.abs(vel.y) < 0.005 && Math.abs(depthTarget - depth) < 0.002
  if (pointer.fresh || !settled) {
    frame = requestAnimationFrame(step)
  } else {
    frame = 0
    lastTime = 0
  }
}
const kick = () => {
  if (!frame) frame = requestAnimationFrame(step)
}

const scheduleIdle = (delay: number) => {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(idleTick, delay)
}
const idleTick = () => {
  if (followingPointer || document.hidden) return
  const [x, y, hold] = IDLE[idleStep++ % IDLE.length]!
  target.x = x
  target.y = y
  kick()
  scheduleIdle(hold)
}

const onPointerMove = (e: PointerEvent) => {
  if (e.pointerType === 'touch') return // touch: keep the idle look-around
  pointer.x = e.clientX
  pointer.y = e.clientY
  pointer.fresh = true
  if (!followingPointer) {
    followingPointer = true
    clearTimeout(idleTimer)
  }
  kick()
}

// Cursor left the browser window: face front, then resume looking around.
const onPointerLeave = (e: MouseEvent) => {
  if (e.relatedTarget) return
  followingPointer = false
  pointer.fresh = false
  target.x = 0
  target.y = 0
  kick()
  scheduleIdle(2500)
}

const onVisibility = () => {
  if (!document.hidden && !followingPointer) scheduleIdle(1200)
}

onMounted(() => {
  render()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const name of turnedViews) {
    imgEls[name]?.decode().then(() => decoded.add(name), () => {})
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('scroll', forgetPosition, { passive: true, capture: true })
  window.addEventListener('resize', forgetPosition)
  document.addEventListener('mouseout', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibility)
  scheduleIdle(1800)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('scroll', forgetPosition, { capture: true })
  window.removeEventListener('resize', forgetPosition)
  document.removeEventListener('mouseout', onPointerLeave)
  document.removeEventListener('visibilitychange', onVisibility)
  clearTimeout(idleTimer)
  cancelAnimationFrame(frame)
})
</script>

<style scoped>
.pa {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}

/* Leans toward the cursor (flat transform, set from the script). */
.pa-tilt {
  position: absolute;
  inset: 0;
  will-change: transform;
}

/* Soft shadow follows the character's outline; the bust fades out at the
   bottom instead of ending in a hard cut. In dark mode a faint light rim keeps
   the dark hair visible. */
.pa-turn {
  position: absolute;
  inset: 0;
  filter: drop-shadow(0 4px 6px rgb(15 23 42 / 0.25));
  -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent 98%);
  mask-image: linear-gradient(to bottom, #000 72%, transparent 98%);
  will-change: transform;
}
:global(.dark) .pa-turn {
  filter: drop-shadow(0 0 1px rgb(255 255 255 / 0.35)) drop-shadow(0 4px 8px rgb(0 0 0 / 0.5));
}
.is-on-dark .pa-turn {
  filter: drop-shadow(0 0 1px rgb(255 255 255 / 0.35)) drop-shadow(0 4px 8px rgb(0 0 0 / 0.5));
}

/* Only the active view shows; swap() in the script animates the turn between two. */
.pa-pic {
  position: absolute;
  inset: 0;
  opacity: 0;
}
.pa-pic.is-active {
  opacity: 1;
}
.pa-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
}

.has-float {
  animation: pa-float 3.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
@keyframes pa-float {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -4px, 0); }
}

@media (prefers-reduced-motion: reduce) {
  .has-float { animation: none; }
}
</style>
