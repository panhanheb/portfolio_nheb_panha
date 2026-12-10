---
name: turnaround-chat-avatar
description: Create an animated chat-assistant avatar from one portrait. Generate a 3×3 head-turn sheet (front plus 8 directions), cut the background out into transparent WebPs, and add a Vue/Nuxt component that turns toward the cursor with spring easing and a sliding cross-fade between poses. Use when the user wants an avatar, mascot or chatbot character that looks at the cursor, can be "seen from left, right, top and bottom", or a turnaround/head-turn avatar for a chat button.
metadata:
  category: Animation
  tags: vue, nuxt, avatar, image generation, chatbot
  featured: true
---

# Turnaround chat avatar

What you end up with (as built for the Nheb Panha portfolio chat button):

- A cut-out 3D cartoon character (no background) on the chat button, the chat window header and the admin sign-in panel.
- It **turns to look at the cursor** in 9 directions: front, left, right, up, down and the four diagonals. Each direction is its own picture.
- **Smooth:** spring easing, no jumps when the picture changes, and a cross-fade that slides the way the head turns.
- **Touch screens** (or when the cursor leaves the window): it looks around by itself.
- **Reduced motion:** it stays still, facing front.

The work has three parts:

1. **Generate** one sheet with all 9 views.
2. **Slice and cut out** the views into transparent WebPs.
3. **Drop in** the `ChatPortraitAvatar` component.

## 1. Rules (what makes it look right)

- **One sheet, not 9 separate images.** The character only stays consistent (face, hair, glasses, shirt, light) if every view comes from the same generation.
- **Same framing in every cell:** head centred, top of the hair just below the cell's top edge, shoulders cut off at the bottom. The turn reads as the head moving, not the camera.
- **Plain, solid, saturated background** (bright blue works) that appears nowhere on the character. That makes the cutout clean. Blue eyes are fine; see step 3.
- **"left" means looking toward the left side of the screen.** File names use screen directions, not the character's own left and right.
- **No circle, frame or ring.** The cutout floats with a soft drop shadow, and its bottom edge fades out.
- **Only `opacity` and `transform` animate.** No `perspective()` (see Pitfalls).

## 2. Generate the turnaround sheet

### Prompt (fill in the character)

```text
Character head-turn reference sheet: a 3x3 grid of 9 equal square cells separated
by thin white gutters, showing the SAME 3D cartoon character in every cell
(Pixar-style high-quality 3D render, soft studio lighting). Character: <describe:
age/look, eyes, glasses, hair, beard, skin, expression, clothing>. Each cell is a
head-and-shoulders portrait on the same plain solid bright blue background,
identical scale and framing: head centred, top of the hair just below the top of
the cell, shoulders cut off at the bottom of the cell. The head direction matches
the cell position: centre cell faces the camera straight on; middle-left cell head
turned about 40 degrees so he looks toward the left side of the image; middle-right
cell looks toward the right side of the image; top-middle cell head tilted back
looking up; bottom-middle cell head tilted down looking down; top-left looks up and
to the left; top-right looks up and to the right; bottom-left looks down and to the
left; bottom-right looks down and to the right. Eyes always look the same way as
the head. Same character, same outfit, same lighting in all 9 cells. No text, no
labels, no numbers.
```

Example description used for the portfolio: *friendly young man with big expressive blue eyes, round thin black-rimmed glasses, short messy tousled dark-brown hair, short full dark beard and mustache with a few grey hairs, warm light skin, gentle closed-mouth smile, plain white crew-neck T-shirt.*

Never put the person's name in the prompt; describe their look only.

### Where to generate it

| Tool | Likeness | Notes |
|---|---|---|
| An image tool that accepts the portrait as a reference (ChatGPT, Gemini, …) | Best: it sees the face | The user runs it and sends you the sheet. |
| Figma MCP `generate_image` | A lookalike, since it is **text only** and can't see the portrait | Costs Figma AI credits. Needs a file: call `whoami`, ask which team if there are several plans, then `create_new_file` → `create_session` → `generate_image` (width/height 2048; it returned 1024×1024). If it fails with "Insufficient Figma AI credits", that team is out until the reset date in the error, so ask before trying another team. Download `image.url` with `curl` right away; the link expires in 7 days. Tell the user credits were used. |

Check the sheet before going on: 9 cells, the same character in each, every direction right, white gutters, no text. If the generated front view differs from the user's own portrait, **use the generated front view anyway** and say so. Mixing the real portrait with generated side views makes every turn jump between two different faces.

### Sheet layout → file names

| | col 1 | col 2 | col 3 |
|---|---|---|---|
| row 1 | `up-left` | `up` | `up-right` |
| row 2 | `left` | `front` | `right` |
| row 3 | `down-left` | `down` | `down-right` |

## 3. Slice and cut out the background (Node + sharp)

Install `sharp` in a scratch folder, **not** in the project. It is only a tool for this one step.

```bash
mkdir avatar-tools && cd avatar-tools && npm init -y && npm i sharp
```

**Find the cells.** Scan for all-white columns and rows (the gutters). Rows also show white where the T-shirt reaches a cell's bottom, so trust the columns and use the same positions for rows. For the 1024×1024 sheet the gutters were at 336–342 and 680–686, so the cells start at `0, 343, 687` and are 336 px wide. The script crops 332 px, 2 px inside each cell, so no gutter bleeds in.

**`cutout.mjs`.** Usage: `node cutout.mjs sheet.png out preview`

```js
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const [sheetPath, outDir, previewDir] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true }); mkdirSync(previewDir, { recursive: true })
const NAMES = [['up-left', 'up', 'up-right'], ['left', 'front', 'right'], ['down-left', 'down', 'down-right']]
const STARTS = [0, 343, 687]            // cell origins in the sheet (measure your sheet!)
const SIZE = 332, OUT = 320             // crop size (2px inside each cell), output size
const T_FILL = 110, A0 = 30, A1 = 170, T_HOLE = 28, MIN_HOLE = 25, SPILL = 8

const n4 = (i, x, y) => [x > 0 ? i - 1 : -1, x < SIZE - 1 ? i + 1 : -1, y > 0 ? i - SIZE : -1, y < SIZE - 1 ? i + SIZE : -1]

for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const name = NAMES[r][c]
  const { data } = await sharp(sheetPath)
    .extract({ left: STARTS[c] + 2, top: STARTS[r] + 2, width: SIZE, height: SIZE })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const N = SIZE * SIZE
  const at = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]

  // Background colour: median of the top row and upper side columns.
  const border = []
  for (let x = 0; x < SIZE; x++) border.push(at(x))
  for (let y = 0; y < SIZE * 0.6; y++) { border.push(at(y * SIZE)); border.push(at(y * SIZE + SIZE - 1)) }
  const B = [0, 1, 2].map((k) => border.map((p) => p[k]).sort((a, b) => a - b)[border.length >> 1])

  const d = new Float32Array(N) // colour distance to the background
  for (let i = 0; i < N; i++) { const [R, G, Bl] = at(i); d[i] = Math.hypot(R - B[0], G - B[1], Bl - B[2]) }

  // 1) Background connected to the edges (flood fill). Blue eyes are enclosed by the face, so they're safe.
  const bg = new Uint8Array(N)
  const queue = []
  const seed = (i) => { if (!bg[i] && d[i] < T_FILL) { bg[i] = 1; queue.push(i) } }
  for (let x = 0; x < SIZE; x++) { seed(x); seed((SIZE - 1) * SIZE + x) }
  for (let y = 0; y < SIZE; y++) { seed(y * SIZE); seed(y * SIZE + SIZE - 1) }
  while (queue.length) { const i = queue.pop(); for (const j of n4(i, i % SIZE, (i / SIZE) | 0)) if (j >= 0) seed(j) }
  const outside = bg.slice()

  // 2) Enclosed gaps of pure background colour, e.g. seen through the far glasses lens in side views.
  const seen = new Uint8Array(N)
  const holes = []
  for (let s = 0; s < N; s++) {
    if (bg[s] || seen[s] || d[s] >= T_HOLE) continue
    const comp = [s]; seen[s] = 1
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k]
      for (const j of n4(i, i % SIZE, (i / SIZE) | 0)) if (j >= 0 && !bg[j] && !seen[j] && d[j] < T_HOLE) { seen[j] = 1; comp.push(j) }
    }
    if (comp.length >= MIN_HOLE) { for (const i of comp) bg[i] = 1; holes.push(comp.length) }
  }

  // 3) Soft edges: alpha from colour distance on and next to the background.
  const near = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    if (!bg[i]) continue
    const x = i % SIZE, y = (i / SIZE) | 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx >= 0 && yy >= 0 && xx < SIZE && yy < SIZE) near[yy * SIZE + xx] = 1
    }
  }
  // Distance from the OUTSIDE background (up to SPILL px), for removing blue spill on hair.
  // Gaps from step 2 don't count, so the eyes next to a glasses gap keep their blue.
  const dist = new Uint8Array(N).fill(255)
  let frontier = []
  for (let i = 0; i < N; i++) if (outside[i]) { dist[i] = 0; frontier.push(i) }
  for (let step = 1; step <= SPILL && frontier.length; step++) {
    const next = []
    for (const i of frontier) for (const j of n4(i, i % SIZE, (i / SIZE) | 0)) if (j >= 0 && dist[j] === 255) { dist[j] = step; next.push(j) }
    frontier = next
  }

  const rgba = Buffer.alloc(N * 4)
  for (let i = 0; i < N; i++) {
    const a = near[i] ? Math.min(1, Math.max(0, (d[i] - A0) / (A1 - A0))) : 1
    const p = at(i)
    // Un-mix the background from semi-transparent edge pixels.
    for (let k = 0; k < 3; k++) {
      const v = a > 0 && a < 1 ? (p[k] - (1 - a) * B[k]) / a : p[k]
      rgba[i * 4 + k] = Math.max(0, Math.min(255, Math.round(v)))
    }
    // Despill: near the outline, pull blue-tinted pixels toward neutral.
    if (dist[i] <= SPILL) {
      const R = rgba[i * 4], G = rgba[i * 4 + 1], Bl = rgba[i * 4 + 2]
      const t = Math.min(1, Math.max(0, (Bl - Math.max(R, G)) / 40))
      if (t > 0) {
        const L = 0.3 * R + 0.59 * G + 0.11 * Bl
        rgba[i * 4] = Math.round(R + (Math.min(255, L * 1.04) - R) * t)
        rgba[i * 4 + 1] = Math.round(G + (L - G) * t)
        rgba[i * 4 + 2] = Math.round(Bl + (L * 0.94 - Bl) * t)
      }
    }
    rgba[i * 4 + 3] = Math.round(a * 255)
  }

  const img = sharp(rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } }).resize(OUT, OUT, { kernel: 'lanczos3' })
  const info = await img.clone().webp({ quality: 88, alphaQuality: 92, effort: 6, smartSubsample: true }).toFile(`${outDir}/${name}.webp`)
  await img.clone().png().toFile(`${previewDir}/${name}.png`)
  console.log(`${name}: bg=${B.join(',')} gaps=[${holes.join(',')}] ${info.size}B`)
}
```

| Setting | Value | What it does |
|---|---|---|
| `T_FILL` | 110 | How far from the background colour the edge flood fill may spread (includes half-blended hair edges). |
| `A0` / `A1` | 30 / 170 | Colour distance that maps to alpha 0 → 1 on the outline. |
| `T_HOLE` / `MIN_HOLE` | 28 / 25 px | An enclosed patch counts as background only if it is almost exactly the background colour and at least this big. |
| `SPILL` | 8 px | How deep into the outline the blue spill is removed. |
| `OUT` | 320 | Output size. Covers a 64px button at 3× and the 144px admin image at 2×. About 23 KB per WebP. |

**Check the result.** Composite all 9 on a light background (`#f4f4f5`) and a dark one (`#18181b`) and look at them:

- `gaps=[…]` should appear **only** for side and diagonal views (the far lens). Front, up and down should have none; if they do, the eyes got cut.
- There should be no blue fringe on the hair. If there is, raise `SPILL` a little.
- The eyes are still blue, and the glasses lenses have no blue blob.

## 4. Files

```
app/assets/chatbot/
  front.webp  left.webp  right.webp  up.webp  down.webp
  up-left.webp  up-right.webp  down-left.webp  down-right.webp
```

- Every image in this folder that is named after a view is picked up at build time (`import.meta.glob`, hashed URLs). Swapping the character later means only replacing these files.
- `.jpg`, `.png` and `.webp` all work. `top`/`bottom` (and `top-left`, …) work as aliases.
- Missing views are fine: a diagonal falls back to the nearest straight view. With only `front`, the picture just leans toward the cursor.
- Use transparent WebP, not JPEG: JPEG has no transparency, and its artefacts ruin the cutout edge.

## 5. Component: `app/components/ChatPortraitAvatar.vue`

It fills its parent, so size it with a wrapper (`h-10 w-10`, `h-16 w-16`, `h-36 w-36`). Props:

| Prop | Default | Use |
|---|---|---|
| `alt` | `''` | Alt text. Leave empty when a visible name sits next to it. |
| `float` | `false` | Gentle bob (3.4s); use on the big button and the admin panel. |
| `onDark` | `false` | Adds the light rim around the hair on a surface that is dark even in light theme (the admin brand panel). In dark theme the rim is on automatically. |

```vue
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
```

### How the motion works

1. **Aim:** the cursor's offset from the avatar becomes a gaze target from −1 to 1 on each axis. A full turn needs the cursor 180 px away, **or less when the screen edge is closer** (`reach`). Without that, a button in the bottom-right corner could never look right or down.
2. **Spring:** gaze moves toward the target with a critically damped spring (`STIFFNESS` 70), using real frame time, so it eases in and out and never overshoots.
3. **Pick a picture:** front while the gaze is under 0.35. Above 0.6 it picks one of 8 directions (45° sectors), switching to a neighbour only once the gaze is 30° past the current direction (hysteresis, so it doesn't flicker).
4. **Swap:** a 240 ms cross-fade in which the old picture drifts 4% the way the head turns and the new one slides in from the other side. Animated with the Web Animations API on the wrapper `<span>`.
5. **Lean on top:** a small flat squash and shift toward the gaze. Full strength on the front picture, half on a turned one (which already shows the turn). That strength eases over about 200 ms.
6. **Idle:** with no mouse it sweeps through the views on a timer. Touch input never takes over.

## 6. Using it

```html
<!-- Chat button (64px), bottom-right -->
<button class="pointer-events-auto relative h-16 w-16 rounded-full transition-transform duration-300 hover:scale-105 active:scale-95" …>
  <span class="absolute inset-0">
    <ChatPortraitAvatar float aria-hidden="true" />
  </span>
  <!-- unread / close badges go here -->
</button>

<!-- Chat window header (40px), next to the bot's name -->
<div class="h-10 w-10 shrink-0"><ChatPortraitAvatar /></div>

<!-- Admin sign-in brand panel (always dark), 144px -->
<div class="mb-8 h-36 w-36"><ChatPortraitAvatar float on-dark /></div>
```

The images are small (9 × about 23 KB). Turned views load with `fetchpriority="low"`, so they never compete with the page's main content.

## 7. Pitfalls (each one found the hard way)

- **No `perspective()` in the tilt.** Chrome draws a perspective-transformed layer at low resolution, and the avatar looks pixelated (jagged glasses and hair) whenever it is tilted. A flat `rotateY`/`rotateX` without perspective stays sharp.
- **Animate a wrapper, never the `<img>`.** An animated `<img>` gets scaled down on the GPU without smoothing and looks jagged mid-turn.
- **With transparent pictures, every view fades, front included.** Leaving the front picture underneath (fine for opaque images) makes it show through behind turned views.
- **Never change the tilt amount in one frame.** Halving it at the moment of the switch caused a visible jolt (2.8° in a single frame). Ease it.
- **Spring, not plain easing:** `look += (target - look) * k` starts at full speed (snappy) and depends on frame rate.
- **Hysteresis on both strength (0.35 / 0.6) and angle**, or the picture flickers when the cursor sits on a boundary.
- **Decode before use:** call `img.decode()` and only switch to decoded views, or the first turn can flash blank.
- **Don't read layout every frame:** measure the position at most every 300 ms, and again on scroll/resize.
- **Background removal:**
  - Flood fill from the edges, never a global colour key, which would cut the blue eyes.
  - Clear enclosed gaps only when they are almost exactly the background colour (the far glasses lens).
  - Remove the blue spill only within a few px of the outside background.
- **Dark surfaces:** dark hair disappears on a dark background. Use the light rim (automatic in `.dark`, or the `on-dark` prop).

## 8. Verify before calling it done

Drive it in a real browser (Playwright plus Edge/Chrome works):

- [ ] Cursor at 9 positions around the button (including the screen's right and bottom edges) → active picture is `left`, `up-left`, `up`, `up-right`, `right`, `down-right`, `down`, `down-left`, and `front` near the centre.
- [ ] Record the tilt on every frame while sweeping the cursor: the largest single-frame change is **under 0.5°**, and no frame gap is over 25 ms.
- [ ] Filmstrip of one turn (pause the image animations at 0, 50, …, 300 ms): the old pose drifts and fades while the new one slides in. No blank frame.
- [ ] Screenshot at `deviceScaleFactor: 3` while tilted: edges are **sharp**, not pixelated.
- [ ] No mouse for about 2 s: the idle look-around cycles through the views.
- [ ] `reducedMotion: 'reduce'`: front only, no float, no movement.
- [ ] Light and dark theme, plus any always-dark panel: the hair outline is visible.
- [ ] No console errors, and `npm run build` passes.

## 9. Later changes

- **New character or new art:** re-run steps 2 and 3 and replace the files in `app/assets/chatbot/`. No code changes.
- **Even smoother turns:** generate in-between angles, e.g. a second sheet at about 20°. That needs more views per direction and a component change to blend between neighbours. Nine views give a quick blended turn, not a continuous rotation.
- **Different size:** keep `OUT` at least 2× the largest display size (in CSS px).
