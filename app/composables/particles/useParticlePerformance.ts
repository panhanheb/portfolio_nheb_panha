// Performance controller for the particle background: WebGL detection, a starting particle
// count per device, and a frame-rate check that draws fewer particles while frames are slow.
import type { DeviceEnv, DeviceTier } from '../../types/particle.types'
import { deviceTierFactor, performanceConfig } from '../../config/particle.config'

const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i

/** Whether WebGL 2 works here (three.js needs it), and the GPU name if the browser gives one.
    Uses a throwaway context and releases it straight away. */
export function probeWebGL(): { supported: boolean; gpu: string } {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return { supported: false, gpu: '' }
    let gpu = String(gl.getParameter(gl.RENDERER) ?? '')
    // Chrome masks RENDERER; ask for the real name only then (Firefox warns about the extension).
    if (/^webkit webgl$/i.test(gpu)) {
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      if (info) gpu = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? gpu)
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { supported: true, gpu }
  } catch {
    return { supported: false, gpu: '' }
  }
}

export function readDeviceEnv(gpu: string): DeviceEnv {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  return {
    width: window.innerWidth,
    cores: nav.hardwareConcurrency || 4,
    memory: nav.deviceMemory,
    coarsePointer: window.matchMedia('(pointer: coarse)').matches,
    saveData: nav.connection?.saveData === true,
    gpu,
  }
}

/** A rough device class. Browsers don't say how fast the GPU is, so this goes by screen width,
    pointer type, CPU cores and memory; the frame-rate check corrects it at run time. */
export function detectDeviceTier(env: DeviceEnv): DeviceTier {
  if (env.saveData || SOFTWARE_GPU.test(env.gpu)) return 'low'
  if (env.coarsePointer) {
    if ((env.memory !== undefined && env.memory <= 2) || env.cores <= 2) return 'low'
    return env.width >= 768 ? 'tablet' : 'mobile'
  }
  if (env.cores >= 8 && (env.memory ?? 8) >= 8 && env.width >= 1680) return 'high'
  if (env.width < 1440 || env.cores <= 4) return 'laptop'
  return 'standard'
}

/** The particle count for a device tier, from the count wanted on a standard desktop. */
export function particleCountFor(baseCount: number, tier: DeviceTier): number {
  return Math.max(1, Math.round(baseCount * deviceTierFactor[tier]))
}

/** Watches frame times. While the average stays under `minFps`, it lowers the drawn particle
    count step by step, then the pixel ratio. It never raises them again in the same session. */
export function useParticlePerformance(options: {
  capacity: number
  onChange: (count: number, pixelScale: number) => void
  onSample?: (fps: number) => void
  /** Thresholds and steps; the particle background's by default. */
  settings?: typeof performanceConfig
}) {
  const cfg = options.settings ?? performanceConfig
  const floor = Math.min(options.capacity, cfg.minParticles)
  let count = options.capacity
  let pixelScale = 1
  let warm = 0
  let frames = 0
  let elapsed = 0
  let fps = 0

  function resume() {
    warm = 0
    frames = 0
    elapsed = 0
  }

  /** Call once per frame with the real time since the last frame, in seconds. */
  function sample(dt: number) {
    if (dt <= 0 || dt > 0.25) return // a pause or a background tab, not a slow frame
    if (warm < cfg.warmup) {
      warm += dt
      return
    }
    frames++
    elapsed += dt
    if (elapsed < cfg.sampleWindow) return
    fps = frames / elapsed
    frames = 0
    elapsed = 0
    options.onSample?.(fps)
    if (fps >= cfg.minFps) return
    if (count > floor) {
      count = Math.max(floor, Math.round(count * cfg.stepDown))
    } else if (pixelScale > cfg.lowPixelScale) {
      pixelScale = cfg.lowPixelScale
    } else {
      return
    }
    options.onChange(count, pixelScale)
    resume()
  }

  return {
    sample,
    resume,
    get fps() { return fps },
    get count() { return count },
    get pixelScale() { return pixelScale },
  }
}
