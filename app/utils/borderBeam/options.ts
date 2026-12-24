// Pure parts of the BorderBeam wrapper, ported from the border-beam 1.4.1 React component.
// Kept apart from core.js so the component can load the generator lazily and the tests can
// check these rules without a DOM.
import type {
  BeamStyleOptions,
  BeamTheme,
  BorderBeamColorVariant,
  BorderBeamSize,
  SizeConfig,
  ThemeColors,
} from './core'

export type BorderBeamTheme = BeamTheme | 'auto'

/** The props that shape the stylesheet (strength and active only change attributes). */
export interface BeamSettings {
  size: BorderBeamSize
  colorVariant: BorderBeamColorVariant
  staticColors: boolean
  duration?: number
  borderRadius?: number
  brightness?: number
  saturation?: number
  hueRange: number
  glowSize: number
}

export interface BeamPresets {
  sizePresets: Record<BorderBeamSize, SizeConfig>
  sizeThemePresets: Record<BorderBeamSize, Record<BeamTheme, ThemeColors>>
}

export const isPulseSize = (size: BorderBeamSize) => size === 'pulse-inner' || size === 'pulse-outside'

/**
 * 'auto' follows the site's dark mode (a `dark` class on the element or an ancestor, as
 * Tailwind reads it), not the system setting the React version reads: on this site the
 * class is what decides the background.
 */
export function resolveBeamTheme(theme: BorderBeamTheme, pageDark: boolean): BeamTheme {
  return theme === 'auto' ? (pageDark ? 'dark' : 'light') : theme
}

/** Turns an instance id into one that is safe in a custom property and keyframe name. */
export function beamId(raw: string): string {
  return `beam-${raw.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

/** Glow strength, clamped to 0..1; anything that is not a number means full strength. */
export function beamStrength(strength: number): number {
  return Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 1
}

/**
 * The generator's options, derived exactly as the React component derives them. The radius
 * is the prop, then the one read from the wrapped element, then the preset's.
 */
export function beamStyleOptions(
  settings: BeamSettings,
  theme: BeamTheme,
  id: string,
  detectedRadius: number | null,
  presets: BeamPresets,
): BeamStyleOptions {
  const { size, colorVariant } = settings
  const colors = presets.sizeThemePresets[size][theme]
  const preset = presets.sizePresets[size]
  return {
    id,
    borderRadius: settings.borderRadius ?? detectedRadius ?? preset.borderRadius,
    borderWidth: preset.borderWidth,
    duration: settings.duration ?? (size === 'line' ? 3.1 : isPulseSize(size) ? 2.3 : 1.96),
    strokeOpacity: colors.strokeOpacity,
    innerOpacity: colors.innerOpacity,
    bloomOpacity: colors.bloomOpacity,
    innerShadow: colors.innerShadow,
    size,
    colorVariant,
    staticColors: colorVariant === 'mono' ? true : settings.staticColors,
    brightness: settings.brightness ?? colors.brightness ?? 1.3,
    saturation: settings.saturation ?? colors.saturation,
    hueRange: size === 'line' ? Math.min(settings.hueRange, 13) : settings.hueRange,
    theme,
    hairlineOpacity: colors.hairlineOpacity,
    glowSize: settings.glowSize,
  }
}

/**
 * The generator styles the bloom layer with a descendant selector, which would also reach the
 * bloom of a beam nested inside this one (a glowing button in a glowing card). The bloom is
 * always the wrapper's own child, so a child selector styles the same element and no other.
 */
export function ownBloomOnly(css: string): string {
  return css.replaceAll('] [data-beam-bloom]', '] > [data-beam-bloom]')
}

/** Scale of the 'pulse-outside' halo for an element of this size (tuned for 350 x 140). */
export function pulseGlowScale(width: number, height: number): { x: number, y: number } {
  const clamp = (n: number) => Math.max(0.35, Math.min(4, n))
  return { x: +clamp(width / 350).toFixed(3), y: +clamp(height / 140).toFixed(3) }
}

/** Reads a positive border radius (px) from computed style, or null. */
export function parseRadius(value: string): number | null {
  const radius = Number.parseFloat(value)
  return Number.isNaN(radius) || radius <= 0 ? null : radius
}
