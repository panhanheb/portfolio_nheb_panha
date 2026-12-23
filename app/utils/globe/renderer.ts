// The three.js side of the particle globe: renderer, camera, one Points object for the particles
// and one camera-facing square for the atmosphere. composables/globe/useGlobeScene.ts imports this
// file on demand, so three.js and the land data load in their own chunk, never on the server.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import noiseSource from '../../shaders/noise.glsl?raw'
import vertexSource from '../../shaders/globe.vert.glsl?raw'
import fragmentSource from '../../shaders/globe.frag.glsl?raw'
import atmosphereVertex from '../../shaders/atmosphere.vert.glsl?raw'
import atmosphereFragment from '../../shaders/atmosphere.frag.glsl?raw'
import { globeCamera, globeConfig, globeLight, globeMix, globeSeed } from '../../config/globe.config'
import type { GlobeConfig, GlobeData, GlobeFrame } from '../../types/globe.types'
import { clamp, createRandom } from '../particles/math'
import { generateGlobe, toDirection } from './geometry'
import { decodeLandMask, type LandMask } from './land'
import { LAND_MASK } from './landMask'

export interface GlobeRendererOptions {
  data: GlobeData
  config: GlobeConfig
  /** The GPU dropped the context (driver reset, too many contexts): show the fallback. */
  onContextLost: () => void
  /** A shader failed to compile on this GPU: show the fallback. */
  onShaderError: () => void
}

export type GlobeRenderer = ReturnType<typeof createGlobeRenderer>

const DEG = Math.PI / 180
/** Seconds of motion time per pulse. */
const PULSE_PERIOD = 22
/** The draw count at which particles have their configured size. */
const REFERENCE_COUNT = globeConfig.particleCount

let mask: LandMask | null = null

/** Particle data for `count` particles. The land bitmap is decoded once and kept. */
export function buildGlobeData(count: number): GlobeData {
  mask ??= decodeLandMask(LAND_MASK)
  return generateGlobe(count, globeSeed, mask, globeMix)
}

const vertexShader = vertexSource.replace('// @import noise', noiseSource)

/** Where pulse number `n` starts: a repeatable point between 60°S and 60°N. */
function pulseOrigin(n: number, out: Vector3) {
  const random = createRandom(globeSeed + n * 7919)
  const [x, y, z] = toDirection(random() * 120 - 60, random() * 360 - 180)
  return out.set(x, y, z)
}

export function createGlobeRenderer(stage: HTMLElement, options: GlobeRendererOptions) {
  let config = options.config
  const capacity = options.data.seeds.length / 4

  // No depth or stencil buffer: everything blends additively. A transparent canvas, so the
  // background is plain CSS behind it.
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'default' })
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  stage.appendChild(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(globeCamera.fov, 1, 0.1, 50)
  const tanHalf = Math.tan((globeCamera.fov / 2) * DEG)

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(options.data.positions, 3))
  geometry.setAttribute('aSeed', new BufferAttribute(options.data.seeds, 4))
  geometry.setAttribute('aAxis', new BufferAttribute(options.data.axes, 3))

  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: config.particleSize },
    uSizeScale: { value: 1 },
    uDistance: { value: 5 },
    uDensity: { value: 1 },
    uMaxSize: { value: 24 },
    uWave: { value: config.waveStrength },
    uBreath: { value: 1 },
    uIntro: { value: 0 },
    uDof: { value: config.depthOfField },
    uFocus: { value: 4.4 },
    uOpacity: { value: config.opacity },
    uLight: { value: new Vector3() },
    uPulse: { value: new Vector3(0, 0, 1) },
    uPulseCycle: { value: 0 },
    uLand: { value: new Vector3() },
    uOcean: { value: new Vector3() },
    uHighlight: { value: new Vector3(1, 1, 1) },
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: fragmentSource,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false // the shader moves particles, so the stored bounds don't apply
  points.renderOrder = 1
  scene.add(points)

  const atmosphereUniforms = {
    uRim: { value: 1 },
    uExtent: { value: 1.9 },
    uGlowColor: { value: new Vector3() },
    uGlow: { value: 0 },
    uLightView: { value: new Vector2(-0.8, 0.6) },
  }
  const atmosphereGeometry = new PlaneGeometry(2, 2)
  const atmosphereMaterial = new ShaderMaterial({
    uniforms: atmosphereUniforms,
    vertexShader: atmosphereVertex,
    fragmentShader: atmosphereFragment,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const atmosphere = new Mesh(atmosphereGeometry, atmosphereMaterial)
  atmosphere.frustumCulled = false
  atmosphere.renderOrder = 0
  scene.add(atmosphere)

  // The shaders write colors as they are, so hand them sRGB values (three.js keeps colors linear).
  const parsed = new Color()
  const rgb = { r: 0, g: 0, b: 0 }
  const setColor = (target: Vector3, hex: string) => {
    parsed.set(hex)
    parsed.getRGB(rgb, SRGBColorSpace)
    target.set(rgb.r, rgb.g, rgb.b)
  }

  const lightView = new Vector3(...globeLight).normalize()
  atmosphereUniforms.uLightView.value.set(lightView.x, lightView.y).normalize()

  let width = 0
  let height = 0
  let pixelScale = 1
  let drawCount = capacity
  /** Camera distance with the globe fitted to the frame, before the zoom. */
  let fitDistance = 5
  let distance = 5
  let outlinePx = 100
  let pulseIndex = -1

  function applyConfig(next: GlobeConfig) {
    config = next
    uniforms.uSize.value = next.particleSize
    uniforms.uWave.value = next.waveStrength
    uniforms.uDof.value = next.depthOfField
    uniforms.uOpacity.value = next.opacity
    setColor(uniforms.uLand.value, next.color)
    setColor(uniforms.uOcean.value, next.oceanColor)
    setColor(atmosphereUniforms.uGlowColor.value, next.glowColor)
    layout()
  }

  /** Fits the globe and its atmosphere to the canvas, by width on portrait frames. */
  function layout() {
    if (!width || !height) return
    const aspect = width / height
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    fitDistance = globeCamera.fit / (tanHalf * Math.min(1, aspect)) / clamp(config.scale, 0.3, 3)
    sizeUniforms()
  }

  function sizeUniforms() {
    const ratio = Math.min(window.devicePixelRatio || 1, config.maxPixelRatio) * pixelScale
    // Outline radius in CSS pixels, at the current distance.
    const r = uniforms.uBreath.value
    const outline = (r * distance) / Math.sqrt(Math.max(distance * distance - r * r, 1e-3))
    outlinePx = (outline / (distance * tanHalf)) * (height / 2)
    uniforms.uSizeScale.value = ratio * Math.pow((outlinePx * 2) / 500, 0.6)
    uniforms.uMaxSize.value = 24 * ratio
    // Fewer particles are drawn a little larger, but not enough to fill the same area: a
    // sparser globe looks finer than one of coarse dots.
    uniforms.uDensity.value = clamp(Math.pow(REFERENCE_COUNT / drawCount, 0.35), 0.8, 1.45)
    atmosphereUniforms.uRim.value = outline
  }

  function resize(nextWidth: number, nextHeight: number) {
    width = Math.max(1, Math.round(nextWidth))
    height = Math.max(1, Math.round(nextHeight))
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.maxPixelRatio) * pixelScale)
    renderer.setSize(width, height, false)
    layout()
  }

  function update(frame: GlobeFrame) {
    const t = frame.time
    uniforms.uTime.value = t
    uniforms.uIntro.value = frame.intro
    uniforms.uBreath.value = 1 + Math.sin(t * 0.55) * 0.008 * config.waveStrength

    // Pulses: a new start point each period, switched while the ring is faded out.
    const n = Math.floor(t / PULSE_PERIOD)
    if (n !== pulseIndex) {
      pulseIndex = n
      pulseOrigin(n, uniforms.uPulse.value)
    }
    uniforms.uPulseCycle.value = t / PULSE_PERIOD - n

    // Turn around the tilted axis, then lean toward the camera: R = Rx(pitch) · Rz(-tilt) · Ry(yaw).
    points.rotation.set(frame.pitch + frame.followPitch, frame.yaw + frame.followYaw, -config.tilt * DEG, 'XZY')

    // The camera drifts slowly, breathes in and out, and leans toward the pointer.
    distance = fitDistance * frame.zoom * (1 + Math.sin(t * 0.06) * globeCamera.zoom)
    const azimuth = Math.sin(t * 0.041) * globeCamera.drift + frame.parallaxX * globeCamera.parallax
    const elevation = globeCamera.pitch + Math.sin(t * 0.033) * globeCamera.drift * 0.6 - frame.parallaxY * globeCamera.parallax * 0.6
    camera.position.set(
      Math.sin(azimuth) * Math.cos(elevation) * distance,
      Math.sin(elevation) * distance,
      Math.cos(azimuth) * Math.cos(elevation) * distance,
    )
    camera.lookAt(0, 0, 0)

    // The light stays put relative to the camera, so the night side is always on the right.
    uniforms.uLight.value.copy(lightView).applyQuaternion(camera.quaternion)
    uniforms.uDistance.value = distance
    uniforms.uFocus.value = distance - 0.6
    atmosphereUniforms.uGlow.value = frame.glow * config.glow
    sizeUniforms()
  }

  function setDrawCount(count: number) {
    drawCount = clamp(Math.round(count), 1, capacity)
    geometry.setDrawRange(0, drawCount)
    sizeUniforms()
  }

  function setPixelScale(scale: number) {
    pixelScale = scale
    resize(width, height)
  }

  const onContextLost = () => options.onContextLost()
  canvas.addEventListener('webglcontextlost', onContextLost)
  // three.js calls this while it compiles, inside render(); clean up only after render() returns.
  let shaderFailed = false
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    if (shaderFailed) return
    shaderFailed = true
    console.warn('[globe] shader failed to compile:', gl.getShaderInfoLog(vertex) || gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program))
    queueMicrotask(options.onShaderError)
  }

  function render() {
    renderer.render(scene, camera)
  }

  function dispose(contextLost = false) {
    canvas.removeEventListener('webglcontextlost', onContextLost)
    renderer.debug.onShaderError = null
    geometry.dispose()
    material.dispose()
    atmosphereGeometry.dispose()
    atmosphereMaterial.dispose()
    renderer.dispose()
    if (!contextLost) renderer.forceContextLoss()
    canvas.remove()
  }

  applyConfig(config)
  return {
    resize,
    applyConfig,
    update,
    setDrawCount,
    setPixelScale,
    render,
    dispose,
    /** The globe's outline radius in CSS pixels, so a drag can follow the pointer. */
    get radiusPx() { return outlinePx },
  }
}
