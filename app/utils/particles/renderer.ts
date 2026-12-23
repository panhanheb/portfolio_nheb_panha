// The three.js side of the particle background: renderer, camera, one Points object and its
// shader material. composables/particles/useParticleScene.ts imports this file on demand, so
// three.js loads in its own chunk after the page is up, and never on the server.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import noiseSource from '../../shaders/noise.glsl?raw'
import vertexSource from '../../shaders/particle.vert.glsl?raw'
import fragmentSource from '../../shaders/particle.frag.glsl?raw'
import { cameraConfig, interactionConfig } from '../../config/particle.config'
import type { AnimationFrame, ParticleConfig, PointerValues } from '../../types/particle.types'
import { clamp } from './math'

export interface ParticleRendererOptions {
  /** Particles allocated. Fewer can be drawn with setDrawCount(). */
  capacity: number
  seeds: Float32Array
  directions: Float32Array
  /** The first formation; it fills both buffer slots. */
  initial: Float32Array
  config: ParticleConfig
  /** The GPU dropped the context (driver reset, too many contexts): show the fallback. */
  onContextLost: () => void
  /** A shader failed to compile on this GPU: show the fallback. */
  onShaderError: () => void
}

export type ParticleRenderer = ReturnType<typeof createParticleRenderer>

const vertexShader = vertexSource.replace('// @import noise', noiseSource)

export function createParticleRenderer(stage: HTMLElement, options: ParticleRendererOptions) {
  let config = options.config

  // No depth or stencil buffer: particles blend additively and never hide each other.
  // A transparent canvas, so the background is plain CSS behind it.
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'default' })
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  stage.appendChild(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(cameraConfig.fov, 1, 0.1, 60)
  const [camX, camY, camZ] = cameraConfig.position
  camera.position.set(camX, camY, camZ)
  camera.lookAt(0, 0, 0)

  // Two position slots: the shape on show and the next one. A transition uploads the next shape
  // into the free slot once, then only uMorph changes per frame.
  const geometry = new BufferGeometry()
  const slot0 = new BufferAttribute(options.initial.slice(), 3).setUsage(DynamicDrawUsage)
  const slot1 = new BufferAttribute(options.initial.slice(), 3).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', slot0)
  geometry.setAttribute('aTo', slot1)
  geometry.setAttribute('aSeed', new BufferAttribute(options.seeds, 4))
  geometry.setAttribute('aDir', new BufferAttribute(options.directions, 3))

  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: config.particleSize },
    uPixelRatio: { value: 1 },
    uScale: { value: camZ },
    uMorph: { value: 0 },
    uMorphStrength: { value: config.morphStrength },
    uNoiseScale: { value: config.noiseScale },
    uRadial: { value: 0 },
    uFlow: { value: 0 },
    uWave: { value: 0 },
    uSwirl: { value: 0 },
    uBreath: { value: 0 },
    uScatter: { value: 0 },
    uMouse: { value: new Vector2() },
    uMouseStrength: { value: 0 },
    uMouseRadius: { value: interactionConfig.radius },
    uMousePush: { value: interactionConfig.push },
    uAspect: { value: 1 },
    uColor: { value: new Vector3() },
    uHighlight: { value: new Vector3(1, 1, 1) },
    uOpacity: { value: config.opacity },
    uIntro: { value: 0 },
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
  scene.add(points)

  // The shader writes colors as they are, so hand it sRGB values (three.js keeps colors linear).
  const parsed = new Color()
  const rgb = { r: 0, g: 0, b: 0 }
  // Glowing white highlights only work on dark; on light, particles keep to their own color.
  const setLook = (hex: string, blend: ParticleConfig['blend']) => {
    parsed.set(hex)
    parsed.getRGB(rgb, SRGBColorSpace)
    uniforms.uColor.value.set(rgb.r, rgb.g, rgb.b)
    if (blend === 'normal') uniforms.uHighlight.value.set(rgb.r, rgb.g, rgb.b)
    else uniforms.uHighlight.value.set(1, 1, 1)
    material.blending = blend === 'normal' ? NormalBlending : AdditiveBlending
  }
  setLook(config.color, config.blend)

  const onContextLost = () => options.onContextLost()
  canvas.addEventListener('webglcontextlost', onContextLost)
  // three.js calls this while it compiles, inside render(); clean up only after render() returns.
  let shaderFailed = false
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    if (shaderFailed) return
    shaderFailed = true
    console.warn('[particles] shader failed to compile:', gl.getShaderInfoLog(vertex) || gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program))
    queueMicrotask(options.onShaderError)
  }

  let width = 0
  let height = 0
  let pixelScale = 1
  let spin = 0

  /** Fits the formation to the canvas: at `focus` on wide screens; centered and sized to the
      width on tall ones. Particle size follows the shorter side. */
  function layout() {
    const aspect = width / height
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const halfHeight = Math.tan((cameraConfig.fov * Math.PI) / 360) * camZ
    const portrait = aspect < 1
    points.scale.setScalar(config.scale * (portrait ? clamp(aspect * 1.25, 0.3, 1) : 1))
    points.position.set(portrait ? 0 : config.focus[0] * halfHeight * aspect, config.focus[1] * halfHeight, 0)
    uniforms.uAspect.value = aspect
    uniforms.uScale.value = camZ * clamp(Math.min(width, height) / 900, 0.8, 1.3)
  }

  function resize(nextWidth: number, nextHeight: number) {
    if (nextWidth < 1 || nextHeight < 1) return
    width = nextWidth
    height = nextHeight
    const ratio = Math.min(window.devicePixelRatio || 1, config.maxPixelRatio) * pixelScale
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    uniforms.uPixelRatio.value = ratio
    layout()
  }

  function applyConfig(next: ParticleConfig) {
    const lookChanged = next.color !== config.color || next.blend !== config.blend
    config = next
    uniforms.uSize.value = next.particleSize
    uniforms.uOpacity.value = next.opacity
    uniforms.uMorphStrength.value = next.morphStrength
    uniforms.uNoiseScale.value = next.noiseScale
    if (lookChanged) setLook(next.color, next.blend)
    if (width) resize(width, height)
  }

  /** Writes one frame's values. `phase` is time times speed; `dt` is real seconds. */
  function update(phase: number, dt: number, frame: AnimationFrame, pointer: PointerValues) {
    const motion = frame.motion
    uniforms.uTime.value = phase
    uniforms.uMorph.value = frame.morph
    uniforms.uScatter.value = frame.scatter
    uniforms.uIntro.value = frame.intro
    uniforms.uRadial.value = motion.radial
    uniforms.uFlow.value = motion.flow
    uniforms.uWave.value = motion.wave
    uniforms.uSwirl.value = motion.swirl
    uniforms.uBreath.value = motion.breath
    uniforms.uMouse.value.set(pointer.x, pointer.y)
    uniforms.uMouseStrength.value = pointer.strength

    if (config.autoRotate) spin += config.rotationSpeed * motion.spin * dt
    points.rotation.set(motion.tilt + Math.sin(phase * 0.7) * 0.05, spin, Math.sin(phase * 0.43) * 0.035)

    const parallax = interactionConfig.parallax
    camera.position.set(camX + pointer.parallaxX * parallax, camY + pointer.parallaxY * parallax * 0.6, camZ)
    camera.lookAt(0, 0, 0)
  }

  function setShape(slot: 0 | 1, positions: Float32Array) {
    const attribute = slot === 0 ? slot0 : slot1
    ;(attribute.array as Float32Array).set(positions)
    attribute.needsUpdate = true
  }

  function setDrawCount(count: number) {
    geometry.setDrawRange(0, count)
  }

  function setPixelScale(scale: number) {
    pixelScale = scale
    if (width) resize(width, height)
  }

  function render() {
    if (width) renderer.render(scene, camera)
  }

  /** Frees the GPU buffers, the shader program and the WebGL context, and removes the canvas. */
  function dispose(contextLost = false) {
    canvas.removeEventListener('webglcontextlost', onContextLost)
    scene.remove(points)
    geometry.dispose()
    material.dispose()
    renderer.dispose()
    if (!contextLost) renderer.forceContextLoss()
    canvas.remove()
  }

  return { resize, applyConfig, update, setShape, setDrawCount, setPixelScale, render, dispose }
}
