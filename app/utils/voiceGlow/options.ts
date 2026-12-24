// Pure parts of the VoiceBeam wrapper, ported from the voice-glow 0.5.0 React component (its
// two memos) for the default 'glow' look. Kept apart from core.js so the component can load
// the engine lazily and the tests can check these rules without a DOM.
import type {
  BandColors,
  Rgb,
  VoiceBeamColorVariant,
  VoiceBeamMotion,
  VoiceBeamType,
  VoiceDriverConfig,
  VoiceGeometry,
  VoiceStyleOptions,
  VoiceTheme,
  VoiceThemeColors,
  VoiceTypeStyle,
} from './core'

type Core = typeof import('./core')

/** Every tuning prop of the React component that the glow look reads; all optional. */
export interface VoiceSettings extends Partial<Omit<VoiceGeometry, 'pixelSize'>> {
  type: VoiceBeamType
  colorVariant: VoiceBeamColorVariant
  colors?: string[]
  tint?: string
  tintAmount?: number
  bandColors?: Partial<BandColors>
  sensitivity?: number
  threshold?: number
  attack?: number
  release?: number
  breatheDuration?: number
  bands?: boolean
  staticColors?: boolean
  hueRange?: number
  hueDuration?: number
  borderRadius?: number
  brightness?: number
  saturation?: number
  strength?: number
  paused?: boolean
}

export interface VoiceEnvironment {
  theme: VoiceTheme
  /** Radius read from the wrapped element, or null. */
  detectedRadius: number | null
  /** Wrapper area in px² (only measured on Safari, where large elements skip the distortion). */
  area: number
  reducedMotion: boolean
}

export interface VoiceOptions {
  style: VoiceStyleOptions
  driver: VoiceDriverConfig
  /** The --voice-strength value, 0..1. */
  strength: number
  /** Distortion amount after the Safari guard; 0 means no warp layers and no filter. */
  distortion: number
  /** The core light layer is drawn when this is above 0. */
  coreLight: number
  /** feTurbulence detail, already divided by the scale. */
  distortionDetail: number
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** 'auto' follows the site's dark mode (a `dark` class on an ancestor), not the system setting. */
export function resolveVoiceTheme(theme: VoiceTheme | 'auto', pageDark: boolean): VoiceTheme {
  return theme === 'auto' ? (pageDark ? 'dark' : 'light') : theme
}

/** An instance id that is safe in selectors, custom property names and SVG ids. */
export function voiceId(raw: string): string {
  return `voice-${raw.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

/** Builds the stylesheet options and the driver config exactly as the React component does. */
export function voiceOptions(id: string, s: VoiceSettings, env: VoiceEnvironment, core: Core): VoiceOptions {
  const theme = env.theme
  const A = core.resolveVoiceDefaults(s.type, theme, 'glow')
  const Q = Math.max(0.05, s.scale ?? A.scale)
  const glowSize = s.glowSize ?? A.glowSize
  const strokeOpacity = s.strokeOpacity ?? A.strokeOpacity
  const innerOpacity = s.innerOpacity ?? A.innerOpacity
  const bloomOpacity = s.bloomOpacity ?? A.bloomOpacity
  const idle = s.idle ?? A.idle
  const reach = s.reach ?? A.reach
  const spread = s.spread ?? A.spread
  const flow = (s.flow ?? A.flow) * Q
  const bend = (s.bend ?? A.bend) * Q
  const bandStrength = s.bandStrength ?? A.bandStrength
  const bandWidth = (s.bandWidth ?? A.bandWidth) * Q
  const bandPosition = s.bandPosition ?? A.bandPosition
  const bandCurve = s.bandCurve ?? A.bandCurve
  const bandSpread = s.bandSpread ?? A.bandSpread
  const bandSkew = s.bandSkew ?? A.bandSkew
  const bandOffset = (s.bandOffset ?? A.bandOffset) * Q
  const bandTail = s.bandTail ?? A.bandTail
  const bandTailPosition = s.bandTailPosition ?? A.bandTailPosition
  const bandTailCurve = s.bandTailCurve ?? A.bandTailCurve
  const bandTailOverflow = (s.bandTailOverflow ?? A.bandTailOverflow) * Q
  const bandAberration = s.bandAberration ?? A.bandAberration
  const distortionDetail = (s.distortionDetail ?? A.distortionDetail) / Q
  const glowWidth = (s.glowWidth ?? A.glowWidth) * Q
  const glowHeight = (s.glowHeight ?? A.glowHeight) * Q
  const lobeSpacing = (s.lobeSpacing ?? A.lobeSpacing) * Q
  const rangeWidth = (s.rangeWidth ?? A.rangeWidth) * Q
  const rangeHeight = (s.rangeHeight ?? A.rangeHeight) * Q
  const softness = s.softness ?? A.softness
  const coreSize = (s.coreSize ?? A.coreSize) * Q
  const coreLight = clamp(s.coreLight ?? A.coreLight, 0, 3)
  const coreLightWidth = s.coreLightWidth ?? A.coreLightWidth
  const coreLightHeight = s.coreLightHeight ?? A.coreLightHeight
  const strokeScale = s.strokeScale ?? A.strokeScale
  const innerScale = s.innerScale ?? A.innerScale
  const innerHeight = s.innerHeight ?? A.innerHeight
  const bloomScale = s.bloomScale ?? A.bloomScale
  const bloomHeight = s.bloomHeight ?? A.bloomHeight
  // Safari pays dearly for the displacement filter on big elements; the component drops it there.
  const distortion = core.isWebKitOnly && env.area > core.distortionAreaLimit ? 0 : (s.distortion ?? A.distortion)

  const re: VoiceThemeColors = core.themePresets[theme]
  const radius = s.borderRadius ?? env.detectedRadius ?? core.defaultRadius
  const typeStyle: VoiceTypeStyle = core.resolveVoiceStyle(s.type, theme)
  const strength = s.strength ?? typeStyle.strength ?? re.strength ?? 1
  const hueRange = s.hueRange ?? re.hueRange ?? 24
  const hueDuration = s.hueDuration ?? re.hueDuration ?? 12
  const brightness = s.brightness ?? typeStyle.brightness ?? re.brightness
  const saturation = s.saturation ?? typeStyle.saturation ?? re.saturation
  const hueBase = re.hueBase ?? 0

  const style: VoiceStyleOptions = {
    id,
    borderRadius: radius,
    borderWidth: core.borderWidth,
    strokeOpacity: re.strokeOpacity * strokeOpacity,
    innerOpacity: re.innerOpacity * innerOpacity,
    bloomOpacity: re.bloomOpacity * bloomOpacity,
    innerShadow: re.innerShadow,
    colorVariant: s.colorVariant,
    colors: s.colors,
    brightness,
    saturation,
    theme,
    hueBase,
    glowSize: glowSize * Q,
    glowWidth,
    glowHeight,
    strokeScale,
    innerScale,
    innerHeight,
    bloomScale,
    bloomHeight,
    coreSize,
    coreLight,
    coreLightWidth,
    coreLightHeight,
    rangeWidth,
    rangeHeight,
    softness,
    distortion: distortion > 0,
    scale: Q,
    look: 'glow',
  }

  const defaults = core.bandColorDefaults[theme]
  const band = (key: keyof BandColors) => (s.bandColors?.[key] && core.parseColor(s.bandColors[key]!)) || defaults[key]
  const driver: VoiceDriverConfig = {
    id,
    sensitivity: Math.max(0, s.sensitivity ?? 3.1),
    threshold: clamp(s.threshold ?? 0.015, 0, 0.95),
    attack: Math.max(0, s.attack ?? 0.325),
    release: Math.max(0, s.release ?? 0.86),
    idle: clamp(idle, 0, 1),
    breatheDuration: Math.max(0.2, s.breatheDuration ?? 5.2),
    reach: Math.max(0, reach),
    spread: Math.max(0, spread),
    bands: s.bands ?? true,
    flow,
    lobeSpacing: Math.max(0.1, lobeSpacing),
    bend: Math.max(0, bend),
    bandStrength: Math.max(0, bandStrength),
    bandWidth: Math.max(0, bandWidth),
    bandPosition: Math.max(0, bandPosition),
    bandCurve: Math.max(0.3, bandCurve),
    bandSpread: Math.max(0.05, bandSpread),
    bandSkew: clamp(bandSkew, -0.9, 0.9),
    bandOffset,
    bandTail: clamp(bandTail, 0, 1.5),
    bandTailPosition: clamp(bandTailPosition, 0, 0.98),
    bandTailCurve: Math.max(0.5, bandTailCurve),
    bandTailOverflow: Math.max(0, bandTailOverflow),
    bandAberration: clamp(bandAberration, 0, 1),
    rangeWidth,
    rangeHeight,
    theme,
    tint: (s.tint && core.parseRgb(s.tint)) || null,
    tintAmount: clamp(s.tintAmount ?? 1, 0, 1),
    bandColors: { core: band('core'), above: band('above'), mid: band('mid'), below: band('below') },
    distortion: clamp(distortion, 0, 1),
    coreLight,
    scale: Q,
    radius,
    hueRange: Math.max(0, hueRange),
    hueDuration: Math.max(0.5, hueDuration),
    staticColors: s.colorVariant === 'mono' ? true : (s.staticColors ?? false),
    reducedMotion: env.reducedMotion,
    paused: s.paused ?? false,
    look: 'glow',
    lookPlugin: null,
    // The pixel looks paint the palette themselves: the variant's colours with any custom
    // ones in their slots (unused by the glow, kept so the config matches the component's).
    palette: core.voicePalettes[s.colorVariant][theme].map((color, i): Rgb => {
      const custom = s.colors?.[i]
      return (custom && core.parseRgb(custom)) || core.parseRgb(color) || [255, 255, 255]
    }),
    saturation,
    hueBase,
    // Pixel-look settings at the component's defaults; the glow look ignores them.
    pixelSize: Math.max(0.3, A.pixelSize),
    pixelGlow: clamp(core.pixelGlowDefault(s.type, 'glow'), 0, 1),
    pixelDust: Math.max(0, core.pixelDustDefault(s.type)),
    pixelDome: Math.max(0, core.pixelDomeDefault(s.type)),
    pixelMagnet: 0.7,
    dotSize: 1,
    dotGap: 1,
    dotShape: 'round',
    lineWidth: 1,
    lineGap: 1,
    linePattern: 'rows',
    seeThrough: false,
    texture: 0.6,
    gravity: 1,
    surfaceHeight: 1,
    surfaceCurve: 1,
    surfaceTail: 0,
    surfaceTailPosition: 0.6,
    surfaceTailCurve: 2.4,
    surfaceFade: 0.2,
    layers: {
      glowWidth,
      glowHeight,
      innerScale,
      innerHeight,
      bloomScale,
      bloomHeight,
      strokeScale,
      softness,
      coreSize,
      innerOpacity,
      bloomOpacity,
      strokeOpacity,
      brightness,
    },
  }

  return { style, driver, strength: clamp(strength, 0, 1), distortion, coreLight, distortionDetail }
}

/** The feTurbulence base frequency the component writes for this detail. */
export function turbulenceFrequency(detail: number): string {
  return `${(0.012 * detail).toFixed(4)} ${(0.05 * detail).toFixed(4)}`
}

/** Reads a positive border radius (px) from computed style, or null. */
export function parseRadius(value: string): number | null {
  const radius = Number.parseFloat(value)
  return Number.isNaN(radius) || radius <= 0 ? null : radius
}

/**
 * The thinking sweep, built on the package's public `motion` input (the package keeps its own
 * processing state for a paid tier, so this is a simple stand-in, not a copy of it): the lobes
 * gather into one beam that glides from side to side and back, easing at each end.
 *
 * `gather` is how far in (0..1, eased by the caller over time); `t` is seconds since it began.
 */
export function processingMotion(gather: number, t: number, period = 2.4): VoiceBeamMotion | null {
  if (gather <= 0) return null
  // A cosine sweep: slow at the turns, quickest through the centre.
  const offset = -Math.cos((2 * Math.PI * t) / period) * 0.7
  return { gather, offset, stretch: 0.25 * gather, heldLevel: 0.55 }
}

/** Moves `current` toward `target` at `rate` per second, never past it. */
export function approach(current: number, target: number, rate: number, dt: number): number {
  const step = rate * Math.max(0, dt)
  return current < target ? Math.min(target, current + step) : Math.max(target, current - step)
}

/** A key press nudges the typing meter up; it decays linearly back to 0. */
export function typingLevel(peak: number, sinceMs: number, decayMs = 600): number {
  return Math.max(0, peak * (1 - Math.max(0, sinceMs) / decayMs))
}
