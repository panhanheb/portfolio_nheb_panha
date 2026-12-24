<template>
  <!--
    "Me -> skills" map at the top of the Skills section, drawn like a circuit diagram. You sit in
    the middle inside a hub of rings; your skill groups (edited in /admin -> Website -> Skills)
    sit in two columns of numbered panels, each wired to your hub. Wires leave the hub sideways,
    turn once and plug into a port on the panel's edge.
    Always running: sparks flow out along every wire, the hub's rings turn, and the groups light
    up one after another (a comet runs down the wire, the port glows, the group's icons pop).
    Hovering a group holds it. The lit group wears a liquid-metal ring (MetalFx) that moves with
    the light, and your photo sits in another. Phones get a list on a branch line under your photo.
    Animations stop while the map is off screen, and for visitors who ask their system for less
    motion (no sparks, no cycling; CSS motion is stilled by main.css).
    The skills are listed as text in the cards below, so this map is one image for screen readers.
  -->
  <div
    ref="root"
    class="skill-map"
    :class="{ 'is-wide': wide, 'is-shown': shown, 'is-paused': !inView, 'has-metal': metalReady, 'has-photo-metal': photoMetalReady }"
    role="img"
    :aria-label="label"
  >
    <div class="map-backdrop" aria-hidden="true">
      <span class="bd-glow" />
      <!-- An organic particle sphere around your photo (the home hero's background, smaller).
           Two-column layout only: on phones the map is a list. -->
      <BackgroundsOrganicParticleBackground
        v-if="wide"
        particle-style="sphere"
        background="transparent"
        :color="isDark ? '#E5E7EB' : '#334155'"
        :blend="isDark ? 'additive' : 'normal'"
        :opacity="isDark ? 0.75 : 0.45"
        :particle-count="5000"
        :scale="1.15"
        :focus="particleFocus"
      />
    </div>

    <svg
      v-if="wide && hub"
      ref="svg"
      class="map-wires"
      :viewBox="`0 0 ${box.width} ${box.height}`"
      aria-hidden="true"
      focusable="false"
    >
      <!-- Your hub: a dotted outer ring and a dashed ring turning slowly, a ripple, and the ring the wires plug into. -->
      <g class="hub">
        <line class="hub-tick" :x1="hub.x" :x2="hub.x" :y1="hub.y - hub.r - 78" :y2="hub.y - hub.r - 54" />
        <circle class="hub-halo" :cx="hub.x" :cy="hub.y" :r="hub.r + 44" />
        <circle class="hub-dash" :cx="hub.x" :cy="hub.y" :r="hub.r + 18" />
        <circle class="hub-ripple" :cx="hub.x" :cy="hub.y" :r="hub.r" />
        <circle class="hub-ring" :cx="hub.x" :cy="hub.y" :r="hub.r" />
      </g>
      <g v-for="(wire, i) in wires" :key="i" class="circuit" :class="{ 'is-active': i === active }" :style="{ '--i': i }">
        <path class="wire" :d="wire.path" pathLength="1" />
        <path class="wire-comet" :d="wire.path" pathLength="1" />
        <template v-if="flowing">
          <circle v-for="k in 2" :key="k" class="spark" r="3" opacity="0">
            <animateMotion
              :path="wire.path"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="linear"
              :dur="`${wire.dur}s`"
              :begin="sparkBegin(i, k, wire.dur)"
              repeatCount="indefinite"
            />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.85;1" :dur="`${wire.dur}s`" :begin="sparkBegin(i, k, wire.dur)" repeatCount="indefinite" />
          </circle>
        </template>
        <circle class="wire-entry" :cx="wire.entry.x" :cy="wire.entry.y" r="3.5" />
      </g>
    </svg>

    <div class="map-body">
      <div class="map-me">
        <div ref="photoEl" class="me-photo">
          <span class="me-ring" />
          <span class="me-ring me-ring-late" />
          <!-- Libraries.dev Metal: a liquid-metal ring right around your photo, under it, so
               only the rim past the photo's edge shows. Once it draws it replaces the photo's
               accent border; without WebGL2 the border stays. -->
          <div class="me-metal" aria-hidden="true">
            <MetalFx
              class="h-full w-full"
              variant="circle"
              :ring-css-px="PHOTO_RING"
              :shader-scale="photoShaderScale"
              @ready="photoMetalReady = true"
            >
              <span class="block h-full w-full rounded-full" />
            </MetalFx>
          </div>
          <img v-if="photo" :src="photo" alt="" class="me-img" loading="lazy" decoding="async">
          <span v-else class="me-initials">{{ initials }}</span>
        </div>
        <div class="me-text">
          <p class="me-name">{{ c.profile.name }}</p>
          <p class="me-role">{{ c.profile.role }}</p>
        </div>
      </div>

      <!-- Phones: one branch line down both columns. Wide screens: the columns sit either side of you. -->
      <div class="map-trunk">
        <ol v-for="col in columns" :key="col.side" class="map-side" :class="`is-${col.side}`">
          <li
            v-for="{ group, i } in col.items"
            :key="`${i}-${group.title}`"
            :ref="el => setNode(el, i)"
            class="map-node"
            :class="{ 'is-active': i === active }"
            :style="{ '--i': i }"
            @pointerenter="onEnter($event, i)"
            @pointerleave="release"
          >
            <div class="map-card">
              <div class="card-head">
                <span class="card-no">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="material-symbols-outlined card-icon">{{ group.icon }}</span>
                <span class="card-title">{{ group.title }}</span>
                <span class="card-count">{{ group.items.length }}</span>
              </div>
              <ul class="card-body">
                <li v-for="(skill, s) in group.items" :key="skill.name" class="map-chip" :title="skill.name" :style="{ '--s': s }">
                  <Icon :name="skill.icon" class="text-[18px]" />
                </li>
              </ul>
            </div>
            <span class="map-port" />
          </li>
        </ol>
      </div>
    </div>

    <!-- Libraries.dev Metal ring on the lit group. One instance that moves from card to card
         (re-creating it would rebuild the WebGL context); only its ring and glow show, the
         card stays visible through it and keeps the pointer. The engine is tuned for buttons
         (134 x 40): on a card this size the default shader scale leaves the sides bare, 5
         covers the whole ring, and 2 px reads at this size. -->
    <div
      v-if="metalBox"
      class="map-metal"
      :class="{ 'is-on': metalOn }"
      aria-hidden="true"
      :style="{ transform: `translate(${metalBox.x}px, ${metalBox.y}px)` }"
    >
      <MetalFx :ring-css-px="2" :shader-scale="5" @ready="metalReady = true">
        <span class="map-metal-box" :style="{ width: `${metalBox.w}px`, height: `${metalBox.h}px` }" />
      </MetalFx>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { leftCount, sideWires } from '#shared/skillMap'
import type { CircuitWire, MapHub, MapPoint } from '#shared/skillMap'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

/** How long each group stays lit before the next one. */
const CYCLE_MS = 2400
/** Gap between your photo and the ring the wires plug into, in px. */
const HUB_GAP = 10

const { content: c } = useSiteContent()
const { t } = useI18n()

const groups = computed(() => c.value.skills.groups.filter(g => g.title?.trim()))
const columns = computed(() => {
  const all = groups.value.map((group, i) => ({ group, i }))
  const split = leftCount(all.length)
  return [
    { side: 'left' as const, items: all.slice(0, split) },
    { side: 'right' as const, items: all.slice(split) },
  ]
})
const photo = computed(() => c.value.profile.portrait_url?.trim() || '')
const initials = computed(() =>
  c.value.profile.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase(),
)
const label = computed(() =>
  t('skills.mapLabel', { name: c.value.profile.name, groups: groups.value.map(g => g.title).join(', ') }),
)

const root = ref<HTMLElement | null>(null)
const svg = ref<SVGSVGElement | null>(null)
const photoEl = ref<HTMLElement | null>(null)
/** Seen once: plays the entrance (wires draw, cards appear). */
const shown = ref(false)
/** On screen right now: animations run only then. */
const inView = ref(false)
const reduced = ref(false)
/** Wide enough for the two columns (Tailwind's lg). The SVG exists only then, so phones run no sparks. */
const wide = ref(false)
const active = ref(-1)
const hovered = ref<number | null>(null)

const flowing = computed(() => shown.value && !reduced.value)

/** The site theme: light particles that glow on dark, darker plain ones on light. */
const isDark = ref(false)
/** Centers the particle sphere on your photo, in the backdrop's -1..1 coordinates. */
const particleFocus = computed<[number, number]>(() => {
  const h = hub.value
  const b = box.value
  if (!h || !b.width || !b.height) return [0, 0]
  const pad = 12 // the backdrop reaches 0.75rem past the map on each side
  const round = (v: number) => Math.round(v * 1000) / 1000
  return [round(((h.x + pad) / (b.width + pad * 2)) * 2 - 1), round(1 - (h.y / b.height) * 2)]
})
const sparkBegin = (i: number, k: number, dur: number) => `${(i * 0.35 + (k - 1) * (dur / 2)).toFixed(2)}s`

// Only a mouse holds a group: a tap has no "leave", so it would stop the cycle for good.
const onEnter = (event: PointerEvent, i: number) => {
  if (event.pointerType !== 'mouse') return
  hovered.value = i
  active.value = i
}
const release = () => {
  hovered.value = null
}

// ---------- Wires: measured from the real cards, so they fit any card size ----------
const nodeEls: (HTMLElement | undefined)[] = []
const setNode = (el: Element | ComponentPublicInstance | null, i: number) => {
  nodeEls[i] = el instanceof HTMLElement ? el : undefined
}
const box = ref({ width: 0, height: 0 })
const hub = ref<MapHub | null>(null)
const wires = ref<CircuitWire[]>([])

const measure = () => {
  const base = root.value?.getBoundingClientRect()
  const photoBox = photoEl.value
  if (!wide.value || !base || !photoBox) {
    hub.value = null
    wires.value = []
    return
  }
  // The photo grows in on entrance (CSS scale), so take its size from layout, not from the rect.
  const p = photoBox.getBoundingClientRect()
  const nextHub: MapHub = {
    x: Math.round(p.left + p.width / 2 - base.left),
    y: Math.round(p.top + p.height / 2 - base.top),
    r: photoBox.offsetWidth / 2 + HUB_GAP,
  }
  const portsOf = (side: 'left' | 'right'): MapPoint[] =>
    (columns.value.find(col => col.side === side)?.items ?? []).flatMap(({ i }) => {
      const r = nodeEls[i]?.getBoundingClientRect()
      if (!r) return []
      return [{ x: Math.round((side === 'left' ? r.right : r.left) - base.left), y: Math.round(r.top + r.height / 2 - base.top) }]
    })
  const next = [...sideWires(nextHub, 'left', portsOf('left')), ...sideWires(nextHub, 'right', portsOf('right'))]
  const nextBox = { width: Math.round(base.width), height: Math.round(base.height) }
  // Only replace what changed, so a resize that moves nothing doesn't restart the sparks.
  if (JSON.stringify(nextBox) !== JSON.stringify(box.value)) box.value = nextBox
  if (JSON.stringify(nextHub) !== JSON.stringify(hub.value)) hub.value = nextHub
  if (JSON.stringify(next) !== JSON.stringify(wires.value)) wires.value = next
}

let frame = 0
const scheduleMeasure = () => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(measure)
}

let resizer: ResizeObserver | undefined
const observeAll = () => {
  if (!resizer) return
  resizer.disconnect()
  if (!wide.value) return
  for (const el of [root.value, photoEl.value, ...nodeEls]) if (el) resizer.observe(el)
}

watch([wide, () => groups.value.length], async () => {
  await nextTick()
  observeAll()
  scheduleMeasure()
})

// ---------- Metal ring: follows the lit group's card ----------
const metalBox = ref<{ x: number, y: number, w: number, h: number } | null>(null)
const metalOn = ref(false)
/** The metal is drawing (WebGL2 works): it then takes the place of the lit card's outline. */
const metalReady = ref(false)
/**
 * The card's box in the map: its exact position on screen (cards can sit on a fraction of a
 * pixel) and its layout size (unaffected by the entrance scale, over before the first light).
 */
const cardBox = (i: number) => {
  const card = nodeEls[i]?.querySelector<HTMLElement>('.map-card')
  if (!card || !root.value) return null
  const base = root.value.getBoundingClientRect()
  const r = card.getBoundingClientRect()
  const w = card.offsetWidth
  const h = card.offsetHeight
  // Centre the layout size on the rect, so a card still scaling in lands where it will settle.
  return { x: r.left - base.left + (r.width - w) / 2, y: r.top - base.top + (r.height - h) / 2, w, h }
}
let metalTimer: ReturnType<typeof setTimeout> | undefined
// Fade out, jump to the next card, fade back in (a slide would cross your photo).
watch(active, (i) => {
  clearTimeout(metalTimer)
  if (i < 0) {
    metalOn.value = false
    return
  }
  if (!metalBox.value) {
    metalBox.value = cardBox(i)
    requestAnimationFrame(() => { metalOn.value = true })
    return
  }
  metalOn.value = false
  metalTimer = setTimeout(() => {
    metalBox.value = cardBox(i) ?? metalBox.value
    metalOn.value = true
  }, 180)
})
const placeMetal = () => {
  if (metalBox.value && active.value >= 0) metalBox.value = cardBox(active.value) ?? metalBox.value
  measurePhoto()
}

// ---------- Metal ring around your photo ----------
/** Width of the ring, in px; it sits this far outside the photo, so the two edges meet. */
const PHOTO_RING = 3
/** The metal is drawing around your photo: the photo then drops its own accent border. */
const photoMetalReady = ref(false)
const photoSize = ref(0)
const measurePhoto = () => {
  if (photoEl.value) photoSize.value = photoEl.value.offsetWidth
}
/**
 * The engine's default shader scale (1.3) is tuned for a 40 px circle. A bigger circle needs
 * a proportionally bigger one, or the shader is stretched tall and its colour bunches on the
 * left and right sides: about 3.8 around the 112 px photo on wide screens, 2.3 on phones.
 */
const photoShaderScale = computed(() => Math.max(1.3, (1.3 * (photoSize.value + PHOTO_RING * 2)) / 40))
let metalResizer: ResizeObserver | undefined

// SVG (SMIL) animations ignore CSS, so pause them by hand while the map is off screen.
watch([inView, svg], ([visible, el]) => {
  if (!el) return
  if (visible) el.unpauseAnimations()
  else el.pauseAnimations()
})

let timer: ReturnType<typeof setInterval> | undefined
let observer: IntersectionObserver | undefined
let motionQuery: MediaQueryList | undefined
let wideQuery: MediaQueryList | undefined
const onMotionChange = () => {
  reduced.value = !!motionQuery?.matches
  if (reduced.value) active.value = -1
}
const onWideChange = () => {
  wide.value = !!wideQuery?.matches
}
// The theme toggle sets `dark` on <html>; follow it.
let themeObserver: MutationObserver | undefined
const onThemeChange = () => {
  isDark.value = document.documentElement.classList.contains('dark')
}

onMounted(() => {
  onThemeChange()
  themeObserver = new MutationObserver(onThemeChange)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  onMotionChange()
  motionQuery.addEventListener('change', onMotionChange)
  wideQuery = window.matchMedia('(min-width: 1024px)')
  onWideChange()
  wideQuery.addEventListener('change', onWideChange)

  resizer = new ResizeObserver(scheduleMeasure)
  observeAll()
  scheduleMeasure()
  metalResizer = new ResizeObserver(placeMetal)
  if (root.value) metalResizer.observe(root.value)
  measurePhoto()

  observer = new IntersectionObserver(([entry]) => {
    inView.value = !!entry?.isIntersecting
    if (inView.value) shown.value = true
  }, { threshold: 0.15 })
  if (root.value) observer.observe(root.value)

  // Light the next group; wait while hovered, off screen, in a background tab or with less motion.
  timer = setInterval(() => {
    const count = groups.value.length
    if (!count || reduced.value || hovered.value !== null || !inView.value || document.hidden) return
    active.value = (active.value + 1) % count
  }, CYCLE_MS)
})

onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(metalTimer)
  cancelAnimationFrame(frame)
  resizer?.disconnect()
  metalResizer?.disconnect()
  observer?.disconnect()
  themeObserver?.disconnect()
  motionQuery?.removeEventListener('change', onMotionChange)
  wideQuery?.removeEventListener('change', onWideChange)
})
</script>

<style scoped>
/* ---------- Panel ---------- */
/*
 * The panel reaches a little past the map (into the page margins), so nothing inside moves.
 * --hub-x / --hub-y: where your photo sits in the panel; the glow centres there.
 */
.skill-map {
  position: relative;
  isolation: isolate;
  padding: 1.25rem 0.25rem;
  --bd-inset: 0 -0.75rem;
  --hub-x: 3rem;
  --hub-y: 3.25rem;
}
.map-backdrop {
  position: absolute;
  inset: var(--bd-inset);
  z-index: -1;
  overflow: hidden;
  border-radius: 1.25rem;
  border: 1px solid rgb(var(--border-rgb) / 0.8);
  background:
    linear-gradient(180deg, rgb(var(--surface-rgb) / 0.7), rgb(var(--bg-rgb) / 0.4) 60%),
    rgb(var(--bg-rgb));
  opacity: 0;
  transition: opacity 0.9s ease;
}
.is-shown .map-backdrop {
  opacity: 1;
}
/* A soft accent glow behind you that slowly breathes. */
.bd-glow {
  position: absolute;
  left: var(--hub-x);
  top: var(--hub-y);
  width: 34rem;
  height: 34rem;
  translate: -50% -50%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgb(var(--accent-rgb) / 0.2), rgb(var(--accent-rgb) / 0.05) 40%, transparent 68%);
  animation: glow-breathe 7s ease-in-out infinite;
}

/* ---------- You ---------- */
.me-photo {
  position: relative;
  flex-shrink: 0;
  width: 4rem;
  height: 4rem;
}
.me-img,
.me-initials {
  position: relative;
  z-index: 1;
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  object-fit: cover;
  border: 2px solid rgb(var(--accent-rgb) / 0.7);
  background: rgb(var(--surface-rgb));
  box-shadow: 0 0 0 4px rgb(var(--bg-rgb)), 0 0 36px -6px rgb(var(--accent-rgb) / 0.65);
}
.me-initials {
  font-weight: 700;
  color: rgb(var(--accent-rgb));
}
/* The metal ring (MetalFx) under your photo, 3 px (PHOTO_RING) bigger on every side. Only its
   ring and glow show: the engine's own surface is cleared. */
.me-metal {
  position: absolute;
  inset: -3px;
  z-index: 0;
  pointer-events: none;
}
.me-metal :deep(.metal-fx-root) {
  background: transparent !important;
}
.me-metal :deep(.metal-fx-content) {
  height: 100%;
}
/* Once the metal draws, the photo's border and dark gap would cover it. */
.has-photo-metal .me-img,
.has-photo-metal .me-initials {
  border-width: 0;
  box-shadow: none;
}
/* Two rings ripple out from the photo, half a beat apart (phones; wide screens use the hub). */
.me-ring {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  border: 2px solid rgb(var(--accent-rgb) / 0.5);
  animation: ring-pulse 2.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}
.me-ring-late {
  animation-delay: 1.4s;
}
.me-name {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgb(var(--accent-rgb));
}
.me-role {
  margin-top: 0.2rem;
  font-size: 0.75rem;
  color: rgb(var(--muted-rgb));
}

/* ---------- Group panels ---------- */
.map-card {
  position: relative;
  z-index: 1;
  overflow: hidden;
  border-radius: 0.875rem;
  border: 1px solid rgb(var(--border-rgb));
  background: linear-gradient(180deg, rgb(var(--surface-rgb)), rgb(var(--bg-rgb)));
  transition: border-color 0.35s ease, box-shadow 0.35s ease, opacity 0.6s ease, scale 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.map-node.is-active .map-card {
  border-color: rgb(var(--accent-rgb) / 0.75);
  box-shadow: 0 0 0 1px rgb(var(--accent-rgb) / 0.3), 0 0 32px -8px rgb(var(--accent-rgb) / 0.6);
}
/* Header row: number, icon, title, count, over a divider, like a spec sheet. */
.card-head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.95rem;
  border-bottom: 1px solid rgb(var(--border-rgb));
  font-size: 0.6875rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.card-no {
  font-variant-numeric: tabular-nums;
  color: rgb(var(--muted-rgb));
  transition: color 0.35s ease;
}
.map-node.is-active .card-no {
  color: rgb(var(--accent-rgb));
}
.card-icon {
  font-size: 16px;
  letter-spacing: 0;
  color: rgb(var(--accent-rgb));
}
.card-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  color: rgb(var(--text-rgb));
}
.card-count {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
  color: rgb(var(--muted-rgb));
}
.card-body {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.8rem 0.95rem 0.9rem;
}
/* Not ".chip": main.css already styles that class (tag pills), which would shrink the icons. */
.map-chip {
  display: flex;
  width: 2.25rem;
  height: 2.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.6rem;
  border: 1px solid rgb(var(--border-rgb));
  background: rgb(var(--bg-rgb) / 0.6);
}
/* When a group lights up, its icons pop in turn, just after the comet arrives. */
.map-node.is-active .map-chip {
  animation: chip-pop 0.6s ease-out;
  animation-delay: calc(550ms + var(--s) * 70ms);
}
/* The port: a ring with a dot, where the wire plugs into the panel. */
.map-port {
  position: absolute;
  top: 50%;
  left: 0;
  z-index: 2;
  width: 0.875rem;
  height: 0.875rem;
  translate: -50% -50%;
  border-radius: 9999px;
  border: 1.5px solid rgb(var(--accent-rgb) / 0.7);
  background: rgb(var(--bg-rgb));
  transition: border-color 0.35s ease, box-shadow 0.35s ease, opacity 0.6s ease;
}
.map-port::after {
  content: '';
  position: absolute;
  inset: 0.1875rem;
  border-radius: 9999px;
  background: rgb(var(--accent-rgb) / 0.8);
}
.map-node.is-active .map-port {
  border-color: rgb(var(--accent-rgb));
  box-shadow: 0 0 0 4px rgb(var(--accent-rgb) / 0.15), 0 0 14px rgb(var(--accent-rgb) / 0.7);
}

/* The metal ring over the lit card: above the cards, under the ports (z-index 2). */
.map-metal {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease;
}
.map-metal.is-on {
  opacity: 1;
}
/* Only the ring and glow: the metal's own surface would cover the card. The engine's base
   stylesheet loads after this one, hence !important; nothing in it takes the pointer. */
.map-metal :deep(.metal-fx-root) {
  background: transparent !important;
  pointer-events: none !important;
}
.map-metal-box {
  display: block;
  border-radius: 0.875rem;
  pointer-events: none !important;
}
/* With the metal drawing, the ring is the lit card's border: the accent outline would sit on
   the same pixels and hide it, so only the soft accent glow stays. */
.has-metal .map-node.is-active .map-card {
  border-color: transparent;
  box-shadow: 0 0 32px -8px rgb(var(--accent-rgb) / 0.6);
}

/* Entrance: you and the panels fade and grow in when the map first scrolls into view. */
.map-me,
.map-card,
.map-port {
  opacity: 0;
}
.map-me,
.map-card {
  scale: 0.85;
}
.map-me {
  transition: opacity 0.6s ease, scale 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.map-card {
  transition-delay: 0s, 0s, calc(300ms + var(--i) * 90ms), calc(300ms + var(--i) * 90ms);
}
.map-port {
  transition-delay: 0s, 0s, calc(500ms + var(--i) * 90ms);
}
.is-shown .map-me,
.is-shown .map-card,
.is-shown .map-port {
  opacity: 1;
}
.is-shown .map-me,
.is-shown .map-card {
  scale: 1;
}

/* ---------- Phones: you on top, the groups on a branch line ---------- */
.map-me {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.map-trunk {
  position: relative;
  margin: 1.25rem 0 0 2rem;
  padding-left: 1.5rem;
  border-left: 1px solid rgb(var(--border-rgb));
}
/* A glow runs down the branch line, from you to the groups. */
.map-trunk::before {
  content: '';
  position: absolute;
  left: -1px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(to bottom, transparent, rgb(var(--accent-rgb)), transparent) no-repeat;
  background-size: 100% 22%;
  animation: trunk-run 2.6s linear infinite;
}
.map-side {
  display: grid;
  gap: 0.75rem;
}
.map-side + .map-side {
  margin-top: 0.75rem;
}
.map-node {
  position: relative;
}
/* Short branch from the line to each port; it lights with its group. */
.map-node::before {
  content: '';
  position: absolute;
  left: -1.5rem;
  top: 50%;
  width: 1.5rem;
  height: 1px;
  background: rgb(var(--border-rgb));
  transition: background-color 0.35s ease;
}
.map-node.is-active::before {
  background: rgb(var(--accent-rgb));
}

/* ---------- Wide screens: the groups in two columns, you in the middle ---------- */
.map-wires {
  display: none;
}
@media (min-width: 1024px) {
  .skill-map.is-wide {
    padding: 3rem 0;
    --bd-inset: 0 -1.5rem;
    --hub-x: 50%;
    --hub-y: 50%;
  }
  .is-wide .map-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 22rem minmax(0, 1fr);
    grid-template-areas: 'left me right';
    min-height: 23rem;
  }
  .is-wide .map-wires {
    display: block;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  /* You sit exactly in the middle; your name hangs below the hub's outer ring. */
  .is-wide .map-me {
    grid-area: me;
    align-self: center;
    justify-self: center;
    position: relative;
    z-index: 2;
    display: block;
  }
  .is-wide .me-photo {
    width: 7rem;
    height: 7rem;
  }
  .is-wide .me-ring {
    display: none;
  }
  .is-wide .me-text {
    position: absolute;
    left: 50%;
    top: 100%;
    translate: -50% 0;
    margin-top: 4.5rem;
    white-space: nowrap;
    text-align: center;
  }
  .is-wide .map-trunk {
    display: contents;
  }
  .is-wide .map-trunk::before,
  .is-wide .map-node::before {
    display: none;
  }
  .is-wide .map-side {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1.25rem;
    margin: 0;
  }
  .is-wide .is-left {
    grid-area: left;
  }
  .is-wide .is-right {
    grid-area: right;
  }
  /* Ports sit on the edge that faces you. */
  .is-wide .is-left .map-port {
    left: 100%;
  }

  /* Hub rings. */
  .hub-ring {
    fill: none;
    stroke: rgb(var(--accent-rgb) / 0.85);
    stroke-width: 1.5;
    filter: drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.6));
  }
  .hub-ripple {
    fill: none;
    stroke: rgb(var(--accent-rgb) / 0.6);
    stroke-width: 1.5;
    transform-box: fill-box;
    transform-origin: center;
    animation: hub-ripple 2.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }
  .hub-dash {
    fill: none;
    stroke: rgb(var(--accent-rgb) / 0.4);
    stroke-width: 1.25;
    stroke-dasharray: 6 8;
    animation: hub-turn 18s linear infinite;
  }
  .hub-halo {
    fill: none;
    stroke: rgb(var(--accent-rgb) / 0.35);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-dasharray: 0 14;
    animation: hub-turn 26s linear infinite reverse;
  }
  .hub-tick {
    stroke: rgb(var(--accent-rgb) / 0.55);
    stroke-width: 1.5;
    stroke-linecap: round;
  }
  .hub {
    opacity: 0;
    transition: opacity 0.9s ease 0.2s;
  }
  .is-shown .hub {
    opacity: 1;
  }

  /* Wires draw out from you on entrance, then stay lit faintly. */
  .wire {
    fill: none;
    stroke: rgb(var(--accent-rgb) / 0.4);
    stroke-width: 1.5;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    transition: stroke-dashoffset 1s cubic-bezier(0.65, 0, 0.35, 1) calc(var(--i) * 90ms), stroke 0.35s ease;
  }
  .is-shown .wire {
    stroke-dashoffset: 0;
  }
  .circuit.is-active .wire {
    stroke: rgb(var(--accent-rgb) / 0.9);
    filter: drop-shadow(0 0 4px rgb(var(--accent-rgb) / 0.7));
  }
  /* The lit group's comet: a bright dash that runs from you to the group once. */
  .wire-comet {
    fill: none;
    stroke: rgb(var(--accent-rgb));
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: 0.18 1.2;
    stroke-dashoffset: 0.18;
    opacity: 0;
  }
  .circuit.is-active .wire-comet {
    animation: comet 0.9s cubic-bezier(0.4, 0, 0.2, 1) both;
  }
  .wire-entry {
    fill: rgb(var(--accent-rgb) / 0.75);
    opacity: 0;
    transition: opacity 0.6s ease 0.6s;
  }
  .is-shown .wire-entry {
    opacity: 1;
  }
  .circuit.is-active .wire-entry {
    fill: rgb(var(--accent-rgb));
  }
  .spark {
    fill: rgb(var(--accent-rgb));
    filter: drop-shadow(0 0 4px rgb(var(--accent-rgb) / 0.9));
  }
}

/* Off screen: freeze every CSS loop (the SVG sparks are paused in the script). */
.is-paused *,
.is-paused::before,
.is-paused *::before {
  animation-play-state: paused !important;
}

@keyframes glow-breathe {
  0%, 100% { opacity: 0.75; scale: 1; }
  50% { opacity: 1; scale: 1.08; }
}
@keyframes ring-pulse {
  0% { scale: 1; opacity: 0.7; }
  100% { scale: 1.7; opacity: 0; }
}
@keyframes hub-ripple {
  0% { scale: 1; opacity: 0.8; }
  100% { scale: 1.55; opacity: 0; }
}
@keyframes hub-turn {
  to { stroke-dashoffset: -140; }
}
/* Starts and ends at rest, so the icons never jump while they wait for the comet. */
@keyframes chip-pop {
  0% { scale: 1; }
  35% { scale: 0.78; }
  70% { scale: 1.18; border-color: rgb(var(--accent-rgb) / 0.7); }
  100% { scale: 1; }
}
@keyframes trunk-run {
  0% { background-position: 0 -30%; }
  100% { background-position: 0 130%; }
}
@keyframes comet {
  0% { stroke-dashoffset: 0.18; opacity: 1; }
  85% { opacity: 1; }
  100% { stroke-dashoffset: -1.02; opacity: 0; }
}
</style>
