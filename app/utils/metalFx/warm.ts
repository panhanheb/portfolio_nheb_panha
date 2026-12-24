// Compiles the metal shaders once, in the background, before the engine needs them.
//
// The engine compiles its program synchronously on the first instance, which held the main
// thread for ~175 ms on an Intel UHD 770 (ANGLE / Direct3D 11). Compiling the same sources
// first with KHR_parallel_shader_compile never blocks, and the engine's own compile then
// comes from the browser's program cache (~10 ms on the same machine).
//
// It is also the guard against a GPU that compiles this shader very slowly (another
// Libraries.dev shader took over 90 s on that machine and froze the page): if the
// background compile hasn't finished in time, the metal is skipped and the plain child stays.

/**
 * Resolves once the page has loaded and the main thread is idle (within 3 s of the load
 * either way), so the metal starts after the page's own start-up work.
 */
export function whenPageIdle(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 3000 })
      else setTimeout(resolve, 200)
    }
    if (document.readyState === 'complete') idle()
    else window.addEventListener('load', idle, { once: true })
  })
}

/** How long the background compile may take before the metal is skipped. */
export const WARM_TIMEOUT_MS = 8000

let warming: Promise<boolean> | null = null

/**
 * Resolves true when the engine may start: the program compiled and linked, or the browser
 * has no parallel compile to wait on (then the engine compiles as it always does). False
 * when the compile failed, timed out or the context was lost.
 */
export function warmMetalShaders(vertex: string, fragment: string, timeoutMs = WARM_TIMEOUT_MS): Promise<boolean> {
  warming ??= new Promise<boolean>((resolve) => {
    let gl: WebGL2RenderingContext | null = null
    try {
      // The engine's own context attributes, so the cached program matches.
      const surface = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')
      gl = surface.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }) as WebGL2RenderingContext | null
    } catch {
      gl = null
    }
    const context = gl
    if (!context) {
      resolve(false)
      return
    }
    const finish = (ok: boolean) => {
      try {
        context.getExtension('WEBGL_lose_context')?.loseContext()
      } catch {
        // Already gone.
      }
      resolve(ok)
    }
    const parallel = context.getExtension('KHR_parallel_shader_compile')
    if (!parallel) {
      finish(true)
      return
    }
    const shader = (type: number, source: string) => {
      const s = context.createShader(type)
      if (!s) return null
      context.shaderSource(s, source)
      context.compileShader(s)
      return s
    }
    const vs = shader(context.VERTEX_SHADER, vertex)
    const fs = shader(context.FRAGMENT_SHADER, fragment)
    const program = context.createProgram()
    if (!vs || !fs || !program) {
      finish(false)
      return
    }
    context.attachShader(program, vs)
    context.attachShader(program, fs)
    context.linkProgram(program)

    const started = performance.now()
    const poll = () => {
      if (context.isContextLost()) return finish(false)
      // Reading the completion status never blocks; LINK_STATUS is only read once it is done.
      if (context.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        return finish(!!context.getProgramParameter(program, context.LINK_STATUS))
      }
      if (performance.now() - started > timeoutMs) return finish(false)
      setTimeout(poll, 16)
    }
    poll()
  })
  return warming
}
