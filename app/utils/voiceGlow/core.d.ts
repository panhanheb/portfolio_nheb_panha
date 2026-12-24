// Types for the vendored voice-glow 0.5.0 engine in core.js. Names and shapes follow the
// package's own index.d.ts; the two option objects are what its React component builds.

export type VoiceBeamType = 'default' | 'pill' | 'mobile'
export type VoiceBeamColorVariant = 'colorful' | 'mono' | 'ocean' | 'sunset' | 'forest' | 'candy' | 'ice' | 'gold'
export type VoiceTheme = 'dark' | 'light'
export type Rgb = [number, number, number]

/** Where the glow gathers into one beam; sampled every frame. */
export interface VoiceBeamMotion {
  gather: number
  offset?: number
  stretch?: number
  heldLevel?: number
  cornerFollow?: number
}

export interface VoiceGeometry {
  scale: number
  glowSize: number
  strokeOpacity: number
  innerOpacity: number
  bloomOpacity: number
  idle: number
  reach: number
  spread: number
  flow: number
  bend: number
  bandStrength: number
  bandWidth: number
  bandPosition: number
  bandCurve: number
  bandSpread: number
  bandSkew: number
  bandOffset: number
  bandTail: number
  bandTailPosition: number
  bandTailCurve: number
  bandTailOverflow: number
  bandAberration: number
  distortion: number
  distortionDetail: number
  glowWidth: number
  glowHeight: number
  lobeSpacing: number
  rangeWidth: number
  rangeHeight: number
  softness: number
  coreSize: number
  coreLight: number
  coreLightWidth: number
  coreLightHeight: number
  strokeScale: number
  innerScale: number
  innerHeight: number
  bloomScale: number
  bloomHeight: number
  pixelSize: number
}

export interface VoiceThemeColors {
  strokeOpacity: number
  innerOpacity: number
  bloomOpacity: number
  innerShadow: string
  saturation: number
  brightness: number
  hueRange?: number
  hueDuration?: number
  hueBase?: number
  strength?: number
  bandStrength?: number
}

export interface VoiceTypeStyle {
  brightness?: number
  saturation?: number
  strength?: number
}

export interface BandColors {
  core: string
  above: string
  mid: string
  below: string
}

/** The stylesheet's inputs (the React component's first memo). */
export interface VoiceStyleOptions {
  id: string
  borderRadius: number
  borderWidth: number
  strokeOpacity: number
  innerOpacity: number
  bloomOpacity: number
  innerShadow: string
  colorVariant: VoiceBeamColorVariant
  colors: string[] | undefined
  brightness: number
  saturation: number
  theme: VoiceTheme
  hueBase: number
  glowSize: number
  glowWidth: number
  glowHeight: number
  strokeScale: number
  innerScale: number
  innerHeight: number
  bloomScale: number
  bloomHeight: number
  coreSize: number
  coreLight: number
  coreLightWidth: number
  coreLightHeight: number
  rangeWidth: number
  rangeHeight: number
  softness: number
  distortion: boolean
  scale: number
  look: 'glow' | 'pixel' | 'surface'
}

/** The driver's inputs (the React component's second memo). */
export interface VoiceDriverConfig {
  id: string
  theme: VoiceTheme
  reducedMotion: boolean
  paused: boolean
  bandColors: BandColors
  palette: Rgb[]
  tint: Rgb | null
  look: 'glow' | 'dither'
  lookPlugin: null
  layers: Record<string, number>
  [key: string]: unknown
}

export interface VoiceSources {
  stream: MediaStream | null
  getLevel: () => number
  getMotion: () => VoiceBeamMotion | null | undefined
}

export declare function voiceStyles(options: VoiceStyleOptions): string
export declare function runVoiceDriver(
  el: HTMLElement,
  config: VoiceDriverConfig,
  sources: VoiceSources,
  onLevel?: (level: number) => void,
): () => void
export declare function resetVoiceLevel(el: HTMLElement): void
export declare function resolveVoiceDefaults(type?: VoiceBeamType, theme?: VoiceTheme, look?: 'glow'): VoiceGeometry
export declare function resolveVoiceStyle(type?: VoiceBeamType, theme?: VoiceTheme): VoiceTypeStyle
export declare function pixelGlowDefault(type: VoiceBeamType, look?: string): number
export declare function pixelDustDefault(type: VoiceBeamType): number
export declare function pixelDomeDefault(type: VoiceBeamType): number
export declare function parseRgb(color: string): Rgb | null
/** A CSS colour as the "r, g, b" string the band uses, or null. */
export declare function parseColor(color: string): string | null
export declare function getAudioContext(): AudioContext | null
export declare function isAudioSupported(): boolean

export declare const themePresets: Record<VoiceTheme, VoiceThemeColors>
export declare const voicePalettes: Record<VoiceBeamColorVariant, Record<VoiceTheme, string[]>>
export declare const bandColorDefaults: Record<VoiceTheme, BandColors>
/** Safari (WebKit without Blink): the distortion is skipped on large elements there. */
export declare const isWebKitOnly: boolean
/** The 2D canvas supports `filter`; without it the band draws an extra halo canvas. */
export declare const canvasFilterSupported: boolean
export declare const borderWidth: number
export declare const defaultRadius: number
export declare const distortionAreaLimit: number
export declare const voiceDefaults: VoiceGeometry
export declare const voiceTypePresets: Record<VoiceBeamType, Partial<VoiceGeometry>>
export declare const voiceTypeStyle: Record<VoiceBeamType, VoiceTypeStyle>
