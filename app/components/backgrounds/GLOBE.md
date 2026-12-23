# Particle globe

`ParticleGlobe.client.vue` draws the Earth with 15,000 to 80,000 particles, using three.js and GLSL
shaders, on a black background. The continents come from real coastlines. The globe turns slowly,
its surface moves in waves and pulses, particles twinkle, and an atmosphere glows around it. Drag it
to turn it; a flick keeps it spinning. The docs home (`pages/docs/index.vue`) shows it in the panel
above the quickstart.

```vue
<div class="relative aspect-square bg-black">
  <BackgroundsParticleGlobe />
</div>
```

It fills its positioned parent, like the [organic particle background](README.md). It is decorative
(`aria-hidden`), and the page works the same without it.

## Props

Every prop is optional. The defaults come from `globeConfig` in `app/config/globe.config.ts`.

| Prop | Default | What it does |
|---|---|---|
| `background` | `#000000` | CSS color behind the globe. |
| `color` | `#E5E7EB` | Land particles. Coasts lean toward white. |
| `ocean-color` | `#94A3B8` | The sparse ocean particles and the haze. |
| `glow-color` | `#CBD5E1` | The atmosphere. |
| `particle-count` | `48000` | Particles on a standard desktop. With `responsive`, a large desktop gets 80,000 and a weak phone 15,000. |
| `particle-size` | `1.6` | Size in CSS pixels for a globe about 500 pixels across. Smaller globes get smaller particles. |
| `opacity` | `1` | Overall opacity. |
| `speed` | `1` | Speed of the waves, twinkling, breathing and drift. |
| `rotation-speed` | `0.06` | Turn speed in radians per second (a full turn in about 105 seconds). |
| `wave-strength` | `1` | Surface waves, pulses, flow and breathing. `0` turns them off. |
| `glow` | `1` | Atmosphere strength. `0` turns it off. |
| `depth-of-field` | `1` | Blur away from the focus distance. `0` turns it off. |
| `interactive` | `true` | The globe leans toward a hovering mouse, and the camera follows it a little. |
| `draggable` | `true` | Drag turns the globe, with inertia after release. |
| `auto-rotate` | `true` | Turns the globe on its own. |
| `responsive` | `true` | Picks the count per device and lowers it while frames are slow. |
| `max-pixel-ratio` | `1.75` | Upper limit for the device pixel ratio. |
| `start-longitude` | `105` | Longitude facing the camera at the start, in degrees east (105 is Cambodia). |
| `tilt` | `23.4` | Axial tilt in degrees. |
| `scale` | `1` | Size of the globe in its frame. At 1 there is room for the atmosphere. |

Timing, the particle mix, the drag feel, the camera and the light are set in
`app/config/globe.config.ts` (`globeTiming`, `globeMix`, `globeControls`, `globeCamera`,
`globeLight`, `globeTierFactor`).

## What you see

- **Continents.** Land particles are spread evenly over the land, with brightness following a
  noise field so the land has texture. Coasts are brighter. The oceans get a sparse, faint scatter
  that brightens toward the edge, so the outline stays round over open water.
- **Light.** A key light from the upper left: a day side, a night side on the right, and a brighter
  limb. The far side shows through only faintly, so there is no solid sphere.
- **Motion.** A slow noise current moves particles across the surface. Two crossing waves and a
  noise swell lift it a little. Every 22 seconds a pulse ring runs out from a new point. The globe
  breathes, particles twinkle and sometimes sparkle, and trains of drifters orbit just above the
  surface. The camera drifts and zooms a little. All of it is periodic, so nothing ever jumps.
- **Depth of field.** Particles away from the focus distance (the far side, haze in front) grow
  softer and dimmer.
- **Opening.** The particles swirl in from further out while the camera moves in and the spin
  slows to its speed. GSAP runs this, and the ease back after a drag.
- **Drag.** The surface under the pointer follows it. A flick keeps spinning and slows down. From
  1.2 seconds after release, the globe eases back upright and its turn comes back, over 2.6 seconds. On touch screens, a sideways swipe
  turns the globe and a vertical one scrolls the page (`touch-action: pan-y`).

## How it works

| File | Role |
|---|---|
| `composables/globe/useGlobeScene.ts` | Checks WebGL 2, loads three.js, GSAP and the land data on demand, runs the frame loop, pauses it, frees everything on unmount. |
| `composables/globe/useGlobeControls.ts` | Drag, inertia and hover, with pointer events on the globe itself. |
| `utils/globe/renderer.ts` | three.js: renderer, camera, one `Points` object and a camera-facing square for the atmosphere. |
| `utils/globe/geometry.ts` | Particle data: where each particle is and what kind it is (land, coast, ocean, drifter, haze). |
| `utils/globe/land.ts`, `landMask.ts` | The land bitmap: 1024 × 512 cells, about 9 KB of run lengths. |
| `shaders/globe.vert.glsl`, `globe.frag.glsl` | Particle motion, light, twinkle, depth of field; round particles. |
| `shaders/atmosphere.vert.glsl`, `atmosphere.frag.glsl` | The glow along the limb and around the globe. |
| `scripts/build-land-mask.mjs` | Builds `landMask.ts` from Natural Earth coastlines. |

- **One draw call** for all particles, plus one for the atmosphere. The particle data is uploaded
  once; after that only uniforms change per frame. Nothing is allocated in the frame loop.
- **Loading.** The globe code (15 KB gzipped, with the land data), GSAP (27 KB) and three.js
  (132 KB, shared with the particle background) load after the page has mounted. Building the
  particle data takes about 11 ms for 15,000 particles and 62 ms for 80,000, once.
- **Devices.** The count starts from the device class. If frames average under 45 per second, it
  draws 28% fewer particles, step by step down to 15,000, then lowers the pixel ratio. Particles
  are spread at random, so drawing fewer never leaves a gap.
- **Pausing.** The loop stops while the globe is off screen or the tab is hidden.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, it draws one still frame of the
  formed globe. A drag still turns it, without inertia, and nothing moves on its own.
- **Fallback.** Without WebGL 2, or if the GPU drops the context or a shader fails, it shows a
  still, dotted sphere with a halo, in SVG.
- **State.** The root has `data-state` (`loading`, `running`, `paused`, `static`, `fallback`); the
  stage element has `data-tier`, `data-particles` and `data-fps`, for debugging.

## The land data

`landMask.ts` is generated; don't edit it by hand. To rebuild it, for example at another
resolution:

```sh
npm pack world-atlas@2 && tar -xzf world-atlas-2.0.2.tgz
node scripts/build-land-mask.mjs package/land-50m.json 1024
```

`world-atlas` (ISC license) packages Natural Earth data, which is in the public domain. It is not a
dependency: only the generated bitmap ships. With `PREVIEW=mask.png` the script also writes the
bitmap as a PNG to check it.

## Limits

- The device class is a guess: browsers don't report GPU speed. The frame-rate check corrects it
  downward, never upward.
- Building 80,000 particles blocks the main thread for about 60 ms, once, after the page is up.
- Each globe holds its own WebGL context, as does each particle background.
- The land bitmap has cells of about 0.35°: small islands under that size are missing.
