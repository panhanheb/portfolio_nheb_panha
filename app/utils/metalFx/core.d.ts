// Types for the vendored metal-fx 2.0.11 engine (core.js), taken from the package's
// index.d.ts. Only what the Vue wrapper uses; the glow and rim handles stay opaque.

export type MetalFxPreset = 'chromatic' | 'silver' | 'gold'
export type MetalFxVariant = 'button' | 'circle'
export type PresetTheme = 'dark' | 'light'
export type MetalKind = 'pill' | 'circle'

export interface RimOptions {
  /** Shadow offset, CSS px (positive = light from above). */
  offsetY: number
  /** Blur, CSS px. */
  blur: number
  /** Peak opacity of the rim (0..1). */
  alpha: number
  /** Rim colour, `#rrggbb`. */
  color: string
}

export interface MetalFxInstance {
  canvas: HTMLCanvasElement
  cssWidth: number
  cssHeight: number
  cornerRadius: number
  kind: MetalKind
  ringCssPx: number
  shaderScale: number
  opacityMul: number
  glowGain: number
  visible: boolean
  paused: boolean
  everCopied: boolean
  dpr: number
  scale: number
  deform: unknown
}

export interface CreateInstanceOptions {
  hostCanvas: HTMLCanvasElement
  cssWidth: number
  cssHeight: number
  cornerRadius: number
  kind: MetalKind
  shaderScale?: number
  ringCssPx?: number
  opacityMul?: number
  glowGain?: number
  paused?: boolean
  scale?: number
  onAfterFrame?: () => void
  onComposite?: () => void
  onFirstCopy?: () => void
  mask?: null
}

export type InstancePatch = Partial<Pick<MetalFxInstance,
  'cssWidth' | 'cssHeight' | 'cornerRadius' | 'kind' | 'shaderScale' | 'ringCssPx' | 'opacityMul' | 'glowGain' | 'paused' | 'scale'>>

/** The glow layer's handles (canvas, envelope, perimeter state). */
export type GlowHandles = { readonly __glow: unique symbol }
/** The inner-shadow rim's canvas handles. */
export type RimHandles = { readonly __rim: unique symbol }

export interface GlowGeometry {
  width: number
  height: number
  cornerRadius: number
  kind: MetalKind
  scale: number
}

export interface Preset {
  name: string
  modes: Record<PresetTheme, Record<string, unknown>>
}

export declare function isMetalFxSupported(): boolean
export declare function createInstance(opts: CreateInstanceOptions): MetalFxInstance
export declare function destroyInstance(inst: MetalFxInstance): void
export declare function updateInstance(inst: MetalFxInstance, patch: InstancePatch): void
/** Marks an instance on or off screen; the shared loop skips the ones off screen. */
export declare function setInstanceVisible(inst: MetalFxInstance, visible: boolean): void
/** Re-sizes the instance's canvas after a devicePixelRatio change; true if it changed. */
export declare function refreshInstanceDpr(inst: MetalFxInstance): boolean
export declare function queueGlow(inst: MetalFxInstance): void
export declare function unqueueGlow(inst: MetalFxInstance): void
/** One preset and theme for every instance on the page (they share one GL context). */
export declare function setSharedPreset(name: MetalFxPreset, theme: PresetTheme): void
/** Called with true when the live glow config changes in a way that needs a rebuild. */
export declare function subscribeGlowConfig(fn: (rebuild: boolean) => void): () => void
export declare function createGlow(el: HTMLElement, geometry: GlowGeometry): GlowHandles
export declare function carryGlowState(from: GlowHandles, to: GlowHandles): void
export declare function deformGlow(handles: GlowHandles, deform: unknown): void
export declare const glowRegistry: Map<MetalFxInstance, { handles: GlowHandles, themeRef: { current: PresetTheme } }>
export declare function createInnerShadow(
  el: HTMLElement,
  geometry: { width: number, height: number, cornerRadius: number, kind: MetalKind, ring: number },
  rim: RimOptions,
): RimHandles | null
export declare function deformInnerShadow(handles: RimHandles, deform: unknown): void
export declare function destroyInnerShadow(handles: RimHandles | null): void
export declare const RIM_DEFAULTS: Readonly<RimOptions>
export declare function acquireCursorLight(): void
export declare function releaseCursorLight(): void
export declare function exposeDebug(): void
export declare const PRESETS: Record<MetalFxPreset, Preset>
/** The engine's shader sources (Paper Shaders' sizing vertex and liquidMetal fragment). */
export declare const VERTEX_SHADER: string
export declare const FRAGMENT_SHADER: string
