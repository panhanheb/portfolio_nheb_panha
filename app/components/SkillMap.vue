<template>
  <!--
    "Me -> skills" map at the top of the Skills section. You sit in the centre; your skill
    groups (edited in /admin -> Website -> Skills) sit around you, joined by wires.
    Always running: sparks flow along every wire, rings pulse around your photo, and the groups
    light up one after another (a comet runs down the wire, then the group's icons pop).
    Hovering a group holds it. Wide screens show a ring; phones (and more than 8 groups) a list.
    Behind it all sits a framed panel: a dot grid fading out from you, a breathing glow and, on
    the ring, two dotted orbits drifting around you.
    Animations stop while the map is off screen, and for visitors who ask their system for less
    motion (no sparks, no cycling; CSS motion is stilled by main.css).
    The skills are listed as text in the cards below, so this map is one image for screen readers.
  -->
  <div
    ref="root"
    class="skill-map"
    :class="{ 'is-radial': layout.radial, 'is-shown': shown, 'is-paused': !inView }"
    role="img"
    :aria-label="label"
  >
    <!-- Backdrop: a framed panel with a dot grid fading out from you and a soft glow behind you. -->
    <div class="map-backdrop" aria-hidden="true">
      <span class="bd-glow" />
      <span class="bd-grid" />
    </div>

    <svg
      v-if="layout.radial && wide"
      ref="svg"
      class="map-wires"
      :viewBox="`0 0 ${SKILL_MAP_BOX.width} ${SKILL_MAP_BOX.height}`"
      aria-hidden="true"
      focusable="false"
    >
      <!-- Faint orbits drift around you; the outer one runs through the cards. -->
      <g class="orbits">
        <ellipse class="orbit" :cx="SKILL_MAP_BOX.width / 2" :cy="SKILL_MAP_BOX.height / 2" rx="370" ry="215" />
        <ellipse class="orbit orbit-inner" :cx="SKILL_MAP_BOX.width / 2" :cy="SKILL_MAP_BOX.height / 2" rx="205" ry="120" />
      </g>
      <g v-for="(node, i) in layout.nodes" :key="i" :class="{ 'is-active': i === active }" :style="{ '--i': i }">
        <path class="wire" :d="node.path" pathLength="1" />
        <path class="wire-comet" :d="node.path" pathLength="1" />
        <template v-if="flowing">
          <circle v-for="k in 2" :key="k" class="spark" r="3.5" opacity="0">
            <!-- Only along the visible stretch: from the edge of your photo to the edge of the card. -->
            <animateMotion
              :path="node.path"
              :keyPoints="`${node.sparkFrom};${node.sparkTo}`"
              keyTimes="0;1"
              calcMode="linear"
              :dur="`${FLOW_S}s`"
              :begin="sparkBegin(i, k)"
              repeatCount="indefinite"
            />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.85;1" :dur="`${FLOW_S}s`" :begin="sparkBegin(i, k)" repeatCount="indefinite" />
          </circle>
        </template>
      </g>
    </svg>

    <div class="map-me">
      <div class="me-photo">
        <span class="me-ring" />
        <span class="me-ring me-ring-late" />
        <img v-if="photo" :src="photo" alt="" class="me-img" loading="lazy" decoding="async">
        <span v-else class="me-initials">{{ initials }}</span>
      </div>
      <div class="me-text">
        <p class="text-sm font-semibold text-on-surface">{{ c.profile.name }}</p>
        <p class="mt-0.5 text-xs text-on-surface-variant">{{ c.profile.role }}</p>
      </div>
    </div>

    <ol class="map-groups">
      <li
        v-for="(group, i) in groups"
        :key="`${i}-${group.title}`"
        class="map-node"
        :class="{ 'is-active': i === active }"
        :style="nodeStyle(i)"
        @pointerenter="onEnter($event, i)"
        @pointerleave="release"
      >
        <div class="map-card">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-[18px] text-primary">{{ group.icon }}</span>
            <span class="truncate text-sm font-semibold text-on-surface">{{ group.title }}</span>
            <span class="ml-auto text-[11px] tabular-nums text-on-surface-variant">{{ group.items.length }}</span>
          </div>
          <ul class="mt-2.5 flex flex-wrap gap-1.5">
            <li v-for="(skill, s) in group.items" :key="skill.name" class="map-chip" :title="skill.name" :style="{ '--s': s }">
              <Icon :name="skill.icon" class="text-[17px]" />
            </li>
          </ul>
        </div>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SKILL_MAP_BOX, skillMapLayout } from '#shared/skillMap'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'

/** Seconds a spark takes to travel from you to a group. */
const FLOW_S = 2.6
/** How long each group stays lit before the next one. */
const CYCLE_MS = 2400

const { content: c } = useSiteContent()
const { t } = useI18n()

const groups = computed(() => c.value.skills.groups.filter(g => g.title?.trim()))
const layout = computed(() => skillMapLayout(groups.value.length))
const photo = computed(() => c.value.profile.portrait_url?.trim() || '')
const initials = computed(() =>
  c.value.profile.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase(),
)
const label = computed(() =>
  t('skills.mapLabel', { name: c.value.profile.name, groups: groups.value.map(g => g.title).join(', ') }),
)

const root = ref<HTMLElement | null>(null)
const svg = ref<SVGSVGElement | null>(null)
/** Seen once: plays the entrance (wires draw, cards appear). */
const shown = ref(false)
/** On screen right now: animations run only then. */
const inView = ref(false)
const reduced = ref(false)
/** Wide enough for the ring (Tailwind's lg). The SVG exists only then, so phones run no sparks. */
const wide = ref(false)
const active = ref(-1)
const hovered = ref<number | null>(null)

const flowing = computed(() => shown.value && !reduced.value)

const sparkBegin = (i: number, k: number) => `${(i * 0.4 + (k - 1) * (FLOW_S / 2)).toFixed(2)}s`

const nodeStyle = (i: number) => {
  const node = layout.value.nodes[i]
  return { '--i': i, '--x': node?.left ?? '50%', '--y': node?.top ?? '50%' }
}

// Only a mouse holds a group: a tap has no "leave", so it would stop the cycle for good.
const onEnter = (event: PointerEvent, i: number) => {
  if (event.pointerType !== 'mouse') return
  hovered.value = i
  active.value = i
}
const release = () => {
  hovered.value = null
}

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

onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  onMotionChange()
  motionQuery.addEventListener('change', onMotionChange)
  wideQuery = window.matchMedia('(min-width: 1024px)')
  onWideChange()
  wideQuery.addEventListener('change', onWideChange)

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
  observer?.disconnect()
  motionQuery?.removeEventListener('change', onMotionChange)
  wideQuery?.removeEventListener('change', onWideChange)
})
</script>

<style scoped>
/* ---------- Backdrop ---------- */
/*
 * The panel reaches a little past the map (into the page margins), so nothing inside moves.
 * --hub-x / --hub-y: where your photo sits in the panel; the glow and the grid centre there.
 */
.skill-map {
  position: relative;
  isolation: isolate;
  padding: 1.25rem 0.25rem;
  --bd-inset: 0 -0.75rem;
  --hub-x: 3rem;
  --hub-y: 3.25rem;
  --grid-fade: 120% 90%;
}
.map-backdrop {
  position: absolute;
  inset: var(--bd-inset);
  z-index: -1;
  overflow: hidden;
  border-radius: 1.5rem;
  border: 1px solid rgb(var(--border-rgb) / 0.7);
  background: linear-gradient(180deg, rgb(var(--surface-rgb) / 0.55), rgb(var(--bg-rgb) / 0.35));
  opacity: 0;
  transition: opacity 0.9s ease;
}
.is-shown .map-backdrop {
  opacity: 1;
}
.bd-grid {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgb(var(--text-rgb) / 0.16) 1px, transparent 1.5px);
  background-size: 22px 22px;
  background-position: center;
  -webkit-mask-image: radial-gradient(ellipse var(--grid-fade) at var(--hub-x) var(--hub-y), #000 15%, transparent 75%);
  mask-image: radial-gradient(ellipse var(--grid-fade) at var(--hub-x) var(--hub-y), #000 15%, transparent 75%);
}
/* A soft accent glow behind you that slowly breathes. */
.bd-glow {
  position: absolute;
  left: var(--hub-x);
  top: var(--hub-y);
  width: 30rem;
  height: 30rem;
  translate: -50% -50%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgb(var(--accent-rgb) / 0.16), transparent 65%);
  animation: glow-breathe 7s ease-in-out infinite;
}
/* Ring orbits: dashed, drifting in opposite directions. */
.orbit {
  fill: none;
  stroke: rgb(var(--accent-rgb) / 0.3);
  stroke-width: 1.2;
  stroke-dasharray: 2 7;
  opacity: 0;
  transition: opacity 1.2s ease 0.4s;
  animation: orbit-drift 14s linear infinite;
}
.orbit-inner {
  stroke: rgb(var(--accent-rgb) / 0.22);
  stroke-dasharray: 1 9;
  animation-direction: reverse;
}
.is-shown .orbit {
  opacity: 0.9;
}

/* ---------- Shared: the photo and the cards ---------- */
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
  border: 2px solid rgb(var(--accent-rgb) / 0.6);
  background: rgb(var(--surface-rgb));
  box-shadow: 0 0 0 4px rgb(var(--bg-rgb)), 0 12px 32px -12px rgb(var(--accent-rgb) / 0.6);
}
.me-initials {
  font-weight: 700;
  color: rgb(var(--accent-rgb));
}
/* Two rings ripple out from the photo, half a beat apart. */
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

.map-card {
  border-radius: 1rem;
  border: 1px solid rgb(var(--border-rgb));
  background: rgb(var(--bg-rgb));
  padding: 0.85rem 0.9rem;
  transition: border-color 0.35s ease, box-shadow 0.35s ease, opacity 0.6s ease, scale 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.map-node.is-active .map-card {
  border-color: rgb(var(--accent-rgb) / 0.55);
  box-shadow: 0 0 0 1px rgb(var(--accent-rgb) / 0.25), 0 14px 34px -14px rgb(var(--accent-rgb) / 0.55);
}
/* Not ".chip": main.css already styles that class (tag pills), which would shrink the icons. */
.map-chip {
  display: flex;
  width: 2rem;
  height: 2rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.55rem;
  border: 1px solid rgb(var(--border-rgb));
  background: rgb(var(--surface-rgb));
}
/* When a group lights up, its icons pop in turn, just after the comet arrives. */
.map-node.is-active .map-chip {
  animation: chip-pop 0.6s ease-out;
  animation-delay: calc(550ms + var(--s) * 70ms);
}

/* Entrance: the centre and cards fade and grow in when the map first scrolls into view. */
.map-me,
.map-card {
  opacity: 0;
  scale: 0.85;
}
.map-me {
  transition: opacity 0.6s ease, scale 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.map-card {
  transition-delay: 0s, 0s, calc(300ms + var(--i) * 90ms), calc(300ms + var(--i) * 90ms);
}
.is-shown .map-me,
.is-shown .map-card {
  opacity: 1;
  scale: 1;
}

/* ---------- Phones (and more than 8 groups): you on top, groups on a branch line ---------- */
.map-me {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.map-groups {
  position: relative;
  margin: 1.25rem 0 0 2rem;
  padding-left: 1.5rem;
  border-left: 1px solid rgb(var(--border-rgb));
  display: grid;
  gap: 0.75rem;
}
/* A glow runs down the branch line, from you to the groups. */
.map-groups::before {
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
.map-node {
  position: relative;
}
/* Short branch from the line to each card; it lights with its group. */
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

/* ---------- Wide screens: you in the middle, groups on a ring ---------- */
.map-wires {
  display: none;
}
@media (min-width: 1024px) {
  /* The panel frames the whole ring, with the glow and the grid centred on you. */
  .skill-map.is-radial {
    padding: 0;
    aspect-ratio: 1000 / 620;
    --bd-inset: -2rem -1.5rem;
    --hub-x: 50%;
    --hub-y: 50%;
    --grid-fade: 65% 80%;
  }
  .is-radial .map-wires {
    display: block;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  /* The photo's centre sits exactly where the wires meet; the name hangs below it. */
  .is-radial .map-me {
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    z-index: 2;
    display: block;
  }
  .is-radial .me-photo {
    width: 7rem;
    height: 7rem;
  }
  .is-radial .me-text {
    position: absolute;
    left: 50%;
    top: 100%;
    translate: -50% 0;
    margin-top: 0.75rem;
    white-space: nowrap;
    text-align: center;
    border-radius: 9999px;
    border: 1px solid rgb(var(--border-rgb));
    background: rgb(var(--bg-rgb) / 0.85);
    padding: 0.35rem 0.9rem;
    backdrop-filter: blur(6px);
  }
  .is-radial .map-groups {
    position: static;
    margin: 0;
    padding: 0;
    border: 0;
    display: block;
  }
  .is-radial .map-groups::before,
  .is-radial .map-node::before {
    display: none;
  }
  .is-radial .map-node {
    position: absolute;
    left: var(--x);
    top: var(--y);
    width: 22%;
    translate: -50% -50%;
    z-index: 1;
  }
  /* Cards bob gently, each on its own beat. */
  .is-radial .map-card {
    animation: card-float 6s ease-in-out infinite;
    animation-delay: calc(var(--i) * -1.15s);
  }

  /* Wires draw out from you on entrance, then stay as faint lines. */
  .wire {
    fill: none;
    stroke: rgb(var(--border-rgb));
    stroke-width: 1.5;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    transition: stroke-dashoffset 0.9s cubic-bezier(0.65, 0, 0.35, 1) calc(var(--i) * 90ms), stroke 0.35s ease;
  }
  .is-shown .wire {
    stroke-dashoffset: 0;
  }
  .is-active .wire {
    stroke: rgb(var(--accent-rgb) / 0.45);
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
  .is-active .wire-comet {
    animation: comet 0.9s cubic-bezier(0.4, 0, 0.2, 1) both;
  }
  .spark {
    fill: rgb(var(--accent-rgb));
    filter: drop-shadow(0 0 4px rgb(var(--accent-rgb) / 0.8));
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
@keyframes orbit-drift {
  to { stroke-dashoffset: -180; }
}
@keyframes ring-pulse {
  0% { scale: 1; opacity: 0.7; }
  100% { scale: 1.7; opacity: 0; }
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
@keyframes card-float {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -6px; }
}
@keyframes comet {
  0% { stroke-dashoffset: 0.18; opacity: 1; }
  85% { opacity: 1; }
  100% { stroke-dashoffset: -1.02; opacity: 0; }
}
</style>
