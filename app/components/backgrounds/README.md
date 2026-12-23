# Organic particle background

`OrganicParticleBackground.client.vue` draws thousands of particles in organic 3D formations with
three.js and GLSL shaders. It fills its positioned parent, is decorative (`aria-hidden`) and never
takes pointer events. The home hero (`components/HeroSection.vue`) and the skill map
(`components/SkillMap.vue`) use it.

The particle globe in this folder, `ParticleGlobe.client.vue`, is documented in [GLOBE.md](GLOBE.md).

```vue
<section class="relative isolate overflow-hidden bg-black">
  <BackgroundsOrganicParticleBackground particle-style="morph" :focus="[0.55, 0]" class="-z-10" />
  <!-- content -->
</section>
```

## Props

Every prop is optional. The defaults come from `particleConfig` in `app/config/particle.config.ts`.

| Prop | Default | What it does |
|---|---|---|
| `background` | `#000000` | CSS color behind the particles, or `transparent`. |
| `color` | `#E5E7EB` | Base particle color. Each particle is drawn a little lighter or darker. |
| `particle-style` | `sphere` | `sphere`, `wave`, `vortex`, `nebula`, `galaxy`, `fluid`, `neural`, `ribbon`, `ambient`, or `morph` (cycles through `sequence`). |
| `particle-count` | `12000` | Particles on a standard desktop. With `responsive`, other devices get a share of it. |
| `particle-size` | `1.2` | Size in CSS pixels at the camera's distance. |
| `opacity` | `0.8` | Overall opacity. |
| `speed` | `0.3` | Speed of the organic motion. Changing it never makes the motion jump. |
| `rotation-speed` | `0.15` | Turn speed, in radians per second. |
| `morph-strength` | `0.8` | Strength of the noise deformation. |
| `noise-scale` | `1.5` | Frequency of the deformation: higher gives smaller ripples. |
| `interactive` | `true` | Particles move away from the pointer or finger; the camera follows it a little. |
| `auto-rotate` | `true` | Turns the formation. |
| `responsive` | `true` | Picks the count per device and lowers it while frames are slow. |
| `max-pixel-ratio` | `1.5` | Upper limit for the device pixel ratio. |
| `focus` | `[0, 0]` | Where the formation sits on wide screens, -1 to 1 on each axis. On portrait screens it is centered horizontally and drawn smaller. |
| `scale` | `1.1` | Size of the formation. On portrait screens it is fitted to the width. |
| `blend` | `additive` | `additive` makes overlapping particles glow, for dark backgrounds. `normal` draws plain dots, so a dark `color` shows on a light background. |
| `sequence` | `['sphere', 'wave', 'vortex', 'nebula']` | The shapes `morph` moves through, then back to the first. |

Timing, the motion of each shape, the device tiers, the frame-rate check, the pointer and the
camera are set in `app/config/particle.config.ts` (`morphTiming`, `styleMotion`, `deviceTierFactor`,
`performanceConfig`, `interactionConfig`, `cameraConfig`).

## How it works

| File | Role |
|---|---|
| `composables/particles/useParticleScene.ts` | Checks WebGL 2, loads three.js on demand, runs the frame loop, pauses it, frees everything on unmount. |
| `utils/particles/renderer.ts` | three.js: renderer, camera, one `Points` object with a `ShaderMaterial`. The only file that imports three.js. |
| `composables/particles/useParticleAnimation.ts` | Which shape shows, transitions (dispersion, then reconstruction), the `morph` cycle, the opening. |
| `composables/particles/useParticleInteraction.ts` | Follows the mouse or a finger with passive listeners on `window`. |
| `composables/particles/useParticlePerformance.ts` | WebGL detection, the starting count per device, the frame-rate check. |
| `utils/particles/geometry.ts` | Particle positions for each shape, plus the per-particle variations. |
| `shaders/particle.vert.glsl`, `particle.frag.glsl`, `noise.glsl` | Motion on the GPU: blending two shapes, noise deformation, waves, twist, breathing, pointer push; round soft particles. |

- **One draw call.** All particles are one `BufferGeometry`. A transition uploads the next shape
  into a second buffer once; after that only uniforms change per frame. Nothing is allocated in
  the frame loop, and Vue reactivity is not involved in it.
- **Loading.** three.js is a separate chunk, fetched after the component mounts, so it never
  delays the page. The canvas fades in once the first frame is drawn.
- **Devices.** The count starts from the device class (20,000 on a large desktop down to 1,500
  on a weak phone or with software rendering). If frames average under 45 per second, it draws
  28% fewer particles, step by step to 1,200, then lowers the pixel ratio.
- **Pausing.** The loop stops while the component is off screen or the tab is hidden.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, it draws one still frame of the
  formed shape and redraws it only on resize.
- **Fallback.** Without WebGL 2, or if the GPU drops the context or a shader fails, it shows a
  static dotted glow in CSS.
- **State.** The root has `data-state` (`loading`, `running`, `paused`, `static`, `fallback`);
  the stage element has `data-tier`, `data-particles` and `data-fps`, for debugging.

## Limits

- The device class is a guess: browsers don't report GPU speed. The frame-rate check corrects it
  downward, never upward.
- Browsers that cap frames at 30 per second (some power-saving modes) count as slow, so they
  draw fewer particles than they could.
- Each mounted instance holds its own WebGL context. Browsers allow about 16 at a time.
