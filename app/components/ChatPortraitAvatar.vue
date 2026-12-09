<template>
  <!-- Chat assistant (cut-out character, no background) that turns to look at the cursor.
       Fills its parent, so size it with the wrapper (h-10 w-10, h-16 w-16, ...). -->
  <span ref="rootEl" class="pa" :class="{ 'has-float': float, 'is-on-dark': onDark }">
    <span ref="tiltEl" class="pa-tilt">
      <span ref="turnEl" class="pa-turn">
        <!-- Transparent images, so only the active view is shown (front included). -->
        <img
          v-for="name in allViews"
          :key="name"
          :src="views[name]"
          :alt="name === 'front' ? alt : ''"
          :aria-hidden="name === 'front' && alt ? undefined : 'true'"
          class="pa-img"
          :class="{ 'is-active': view === name }"
          width="320"
          height="320"
          decoding="async"
          :fetchpriority="name === 'front' ? 'auto' : 'low'"
          draggable="false"
        />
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
 * same framing as front.jpg. Missing views are fine: a diagonal falls back to
 * the nearest straight view, and with no picture at all the portrait turns
 * with a 3D tilt only.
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

const look = { x: 0, y: 0 } // eased gaze, -1..1 on each axis (screen directions)
const target = { x: 0, y: 0 }
const pointer = { x: 0, y: 0, fresh: false }
let frame = 0
let followingPointer = false
let idleTimer: ReturnType<typeof setTimeout> | undefined
let idleStep = 0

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

  if (next !== current) view.value = next
}

/** Write the current pose onto the elements. */
const render = () => {
  const { x, y } = look
  // A turned picture already shows the turn, so shift and tilt less on top of it.
  const k = view.value === 'front' ? 1 : 0.5
  if (tiltEl.value) {
    tiltEl.value.style.transform = `perspective(240px) rotateY(${f2(x * 10 * k)}deg) rotateX(${f2(-y * 8 * k)}deg)`
  }
  if (turnEl.value) {
    turnEl.value.style.transform = `translate3d(${f2(x * 4 * k)}%, ${f2(y * 3 * k)}%, 0)`
  }
}

/** How far the cursor must be (px) for a full turn: 180px, or less when the
 *  screen edge is closer. The chat button sits in the bottom-right corner, so
 *  without this the cursor could never get far enough right or below it. */
const reach = (space: number) => Math.max(40, Math.min(180, space - 8))

/** Turn the latest mouse position into a gaze target (once per frame). */
const aim = () => {
  const el = rootEl.value
  if (!el || !pointer.fresh) return
  pointer.fresh = false
  const r = el.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  const dx = pointer.x - cx
  const dy = pointer.y - cy
  target.x = clamp(dx / reach(dx < 0 ? cx : window.innerWidth - cx))
  target.y = clamp(dy / reach(dy < 0 ? cy : window.innerHeight - cy))
}

const step = () => {
  aim()
  look.x += (target.x - look.x) * 0.12
  look.y += (target.y - look.y) * 0.12
  pickView()
  render()
  if (pointer.fresh || Math.abs(target.x - look.x) > 0.002 || Math.abs(target.y - look.y) > 0.002) {
    frame = requestAnimationFrame(step)
  } else {
    frame = 0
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
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('mouseout', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibility)
  scheduleIdle(1800)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove)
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

/* Tilts in 3D toward the cursor. */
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

/* Only the active view shows. The new one fades in quickly while the old one
   lingers a moment, so the outline never blinks. */
.pa-img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  opacity: 0;
  transition: opacity 0.2s ease 0.06s;
}
.pa-img.is-active {
  opacity: 1;
  transition: opacity 0.14s ease;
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
  .pa-img { transition: none; }
}
</style>
