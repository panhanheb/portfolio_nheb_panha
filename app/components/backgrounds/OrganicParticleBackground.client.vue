<template>
  <div class="organic-particles" :class="`is-${state}`" :style="rootStyle" :data-state="state" aria-hidden="true">
    <!--
      Decorative WebGL backdrop: thousands of particles in organic 3D formations. It fills its
      positioned parent and never takes pointer events. See README.md next to this file.
      (The comment sits inside the root: a comment beside it would make a fragment.)
    -->
    <div ref="stage" class="organic-particles__stage"></div>
    <div v-if="state === 'fallback'" class="organic-particles__fallback"></div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { particleConfig } from '../../config/particle.config'
import { useParticleScene } from '../../composables/particles/useParticleScene'
import type { ParticleConfig, ParticleStyle, ShapeStyle } from '../../types/particle.types'

const props = withDefaults(defineProps<{
  /** CSS color behind the particles, or 'transparent'. */
  background?: string
  color?: string
  /** `particleStyle`, not `style`, which Vue keeps for inline styles. */
  particleStyle?: ParticleStyle
  /** Particles on a standard desktop; other devices get a share of it when `responsive`. */
  particleCount?: number
  particleSize?: number
  opacity?: number
  speed?: number
  rotationSpeed?: number
  morphStrength?: number
  noiseScale?: number
  interactive?: boolean
  autoRotate?: boolean
  responsive?: boolean
  maxPixelRatio?: number
  /** Where the formation sits on wide screens, -1 to 1 on each axis. */
  focus?: [number, number]
  /** Size of the formation (tall screens draw it smaller to fit). */
  scale?: number
  /** 'additive' glows on dark backgrounds; 'normal' shows dark particles on light ones. */
  blend?: 'additive' | 'normal'
  /** The shapes `particle-style="morph"` moves through. */
  sequence?: ShapeStyle[]
}>(), {
  background: particleConfig.background,
  color: particleConfig.color,
  particleStyle: particleConfig.style,
  particleCount: particleConfig.particleCount,
  particleSize: particleConfig.particleSize,
  opacity: particleConfig.opacity,
  speed: particleConfig.speed,
  rotationSpeed: particleConfig.rotationSpeed,
  morphStrength: particleConfig.morphStrength,
  noiseScale: particleConfig.noiseScale,
  interactive: particleConfig.interactive,
  autoRotate: particleConfig.autoRotate,
  responsive: particleConfig.responsive,
  maxPixelRatio: particleConfig.maxPixelRatio,
  focus: () => [...particleConfig.focus] as [number, number],
  scale: particleConfig.scale,
  blend: particleConfig.blend,
  sequence: () => [...particleConfig.sequence],
})

const config = computed<ParticleConfig>(() => ({
  background: props.background,
  color: props.color,
  style: props.particleStyle,
  particleCount: props.particleCount,
  particleSize: props.particleSize,
  opacity: props.opacity,
  speed: props.speed,
  rotationSpeed: props.rotationSpeed,
  morphStrength: props.morphStrength,
  noiseScale: props.noiseScale,
  interactive: props.interactive,
  autoRotate: props.autoRotate,
  responsive: props.responsive,
  maxPixelRatio: props.maxPixelRatio,
  focus: props.focus,
  scale: props.scale,
  blend: props.blend,
  sequence: props.sequence,
}))

const stage = ref<HTMLElement | null>(null)
const { state } = useParticleScene(stage, config)

const rootStyle = computed(() => ({
  background: props.background,
  '--particle-color': props.color,
  '--focus-x': `${50 + props.focus[0] * 50}%`,
  '--focus-y': `${50 - props.focus[1] * 50}%`,
}))
</script>

<style scoped>
.organic-particles {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}

.organic-particles__stage {
  position: absolute;
  inset: 0;
}

/* three.js adds the canvas; it fades in once the first frame is drawn. */
.organic-particles__stage :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 1.2s ease;
}
.is-running .organic-particles__stage :deep(canvas),
.is-paused .organic-particles__stage :deep(canvas),
.is-static .organic-particles__stage :deep(canvas) {
  opacity: 1;
}

/* No WebGL: a still, dotted glow where the formation would be. */
.organic-particles__fallback {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at var(--focus-x) var(--focus-y), color-mix(in srgb, var(--particle-color) 14%, transparent), transparent 40%),
    radial-gradient(color-mix(in srgb, var(--particle-color) 50%, transparent) 0.7px, transparent 1.3px) 0 0 / 14px 14px;
  -webkit-mask-image: radial-gradient(circle at var(--focus-x) var(--focus-y), #000 0 16%, rgb(0 0 0 / 0.35) 32%, transparent 50%);
  mask-image: radial-gradient(circle at var(--focus-x) var(--focus-y), #000 0 16%, rgb(0 0 0 / 0.35) 32%, transparent 50%);
}

@media (prefers-reduced-motion: reduce) {
  .organic-particles__stage :deep(canvas) {
    transition: none;
  }
}
</style>
