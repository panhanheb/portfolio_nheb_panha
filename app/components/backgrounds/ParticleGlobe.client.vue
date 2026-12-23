<template>
  <div
    class="particle-globe"
    :class="[`is-${state}`, { 'is-draggable': draggable, 'is-inert': !draggable && !interactive }]"
    :style="{ background }"
    :data-state="state"
    aria-hidden="true"
  >
    <!--
      Decorative WebGL globe: the continents drawn with thousands of particles. It fills its
      positioned parent; drag turns it. See GLOBE.md next to this file.
      (The comment sits inside the root: a comment beside it would make a fragment.)
    -->
    <div ref="stage" class="particle-globe__stage"></div>
    <!-- No WebGL: a still, dotted sphere with a soft halo. -->
    <svg v-if="state === 'fallback'" class="particle-globe__fallback" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern :id="`${uid}-dots`" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.8" :fill="color" />
        </pattern>
        <radialGradient :id="`${uid}-light`" cx="0.32" cy="0.3" r="0.85">
          <stop offset="0" stop-color="#fff" stop-opacity="0.9" />
          <stop offset="0.7" stop-color="#fff" stop-opacity="0.25" />
          <stop offset="1" stop-color="#fff" stop-opacity="0.05" />
        </radialGradient>
        <mask :id="`${uid}-mask`">
          <circle r="68" :fill="`url(#${uid}-light)`" />
        </mask>
        <radialGradient :id="`${uid}-halo`" r="0.5">
          <stop offset="0.72" :stop-color="glowColor" stop-opacity="0" />
          <stop offset="0.76" :stop-color="glowColor" stop-opacity="0.22" />
          <stop offset="1" :stop-color="glowColor" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle r="94" :fill="`url(#${uid}-halo)`" />
      <circle r="68" :fill="`url(#${uid}-dots)`" :mask="`url(#${uid}-mask)`" />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { globeConfig } from '../../config/globe.config'
import { useGlobeScene } from '../../composables/globe/useGlobeScene'
import type { GlobeConfig } from '../../types/globe.types'

const props = withDefaults(defineProps<{
  /** CSS color behind the globe. */
  background?: string
  /** Land particles. */
  color?: string
  oceanColor?: string
  glowColor?: string
  /** Particles on a standard desktop; with `responsive`, devices get 15,000 to 80,000. */
  particleCount?: number
  particleSize?: number
  opacity?: number
  speed?: number
  rotationSpeed?: number
  waveStrength?: number
  glow?: number
  depthOfField?: number
  interactive?: boolean
  draggable?: boolean
  autoRotate?: boolean
  responsive?: boolean
  maxPixelRatio?: number
  /** Longitude facing the camera at the start, degrees east. */
  startLongitude?: number
  /** Axial tilt in degrees. */
  tilt?: number
  scale?: number
}>(), {
  background: globeConfig.background,
  color: globeConfig.color,
  oceanColor: globeConfig.oceanColor,
  glowColor: globeConfig.glowColor,
  particleCount: globeConfig.particleCount,
  particleSize: globeConfig.particleSize,
  opacity: globeConfig.opacity,
  speed: globeConfig.speed,
  rotationSpeed: globeConfig.rotationSpeed,
  waveStrength: globeConfig.waveStrength,
  glow: globeConfig.glow,
  depthOfField: globeConfig.depthOfField,
  interactive: globeConfig.interactive,
  draggable: globeConfig.draggable,
  autoRotate: globeConfig.autoRotate,
  responsive: globeConfig.responsive,
  maxPixelRatio: globeConfig.maxPixelRatio,
  startLongitude: globeConfig.startLongitude,
  tilt: globeConfig.tilt,
  scale: globeConfig.scale,
})

const config = computed<GlobeConfig>(() => ({ ...props }))

const stage = ref<HTMLElement | null>(null)
const { state } = useGlobeScene(stage, config)
const uid = `globe-${useId()}`
</script>

<style scoped>
.particle-globe {
  position: absolute;
  inset: 0;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.particle-globe.is-inert {
  pointer-events: none;
}
/* Sideways drags turn the globe; vertical swipes still scroll the page. */
.particle-globe.is-draggable .particle-globe__stage {
  cursor: grab;
  touch-action: pan-y;
}
.particle-globe.is-draggable .particle-globe__stage[data-dragging] {
  cursor: grabbing;
}

.particle-globe__stage {
  position: absolute;
  inset: 0;
}

/* three.js adds the canvas; it fades in once the first frame is drawn. */
.particle-globe__stage :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.6s ease;
}
.is-running .particle-globe__stage :deep(canvas),
.is-paused .particle-globe__stage :deep(canvas),
.is-static .particle-globe__stage :deep(canvas) {
  opacity: 1;
}

.particle-globe__fallback {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .particle-globe__stage :deep(canvas) {
    transition: none;
  }
}
</style>
