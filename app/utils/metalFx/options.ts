// Pure parts of the MetalFx wrapper, ported from the metal-fx 2.0.11 React component. Kept
// apart from core.js so the component can load the engine lazily and the tests can check
// these rules without WebGL.
import type { MetalFxVariant, MetalKind, PresetTheme, RimOptions } from './core'

export type MetalFxTheme = PresetTheme | 'auto'

/** The engine's shape for a variant: the circle variant is a circle, the rest pills. */
export function metalKind(variant: MetalFxVariant): MetalKind {
  return variant === 'circle' ? 'circle' : 'pill'
}

/**
 * 'auto' follows the site's dark mode (a `dark` class on the element or an ancestor, as
 * Tailwind reads it), not the system setting the React version reads.
 */
export function resolveMetalTheme(theme: MetalFxTheme, pageDark: boolean): PresetTheme {
  return theme === 'auto' ? (pageDark ? 'dark' : 'light') : theme
}

/** Effect strength clamped to 0..1, as the React component clamps it. */
export function metalStrength(strength: number): number {
  return Math.min(1, Math.max(0, strength))
}

/**
 * Corner radius of the ring: half the short side for a circle; otherwise the prop, then the
 * wrapped child's computed radius, then the wrapper's own, never more than half the short
 * side (so `rounded-full` gives a pill).
 */
export function cornerRadius(
  kind: MetalKind,
  width: number,
  height: number,
  prop: number | undefined,
  childRadius: number | null,
  wrapperRadius: number,
): number {
  const half = Math.min(width, height) / 2
  if (kind === 'circle') return half
  const radius = typeof prop === 'number' ? prop : childRadius ?? wrapperRadius
  return Math.min(radius, half)
}

/** Reads a positive finite radius (px) from computed style, or null. */
export function parseRadius(value: string): number | null {
  const radius = Number.parseFloat(value)
  return Number.isFinite(radius) && radius > 0 ? radius : null
}

/** The rim settings for `innerShadow`: off, the defaults, or the defaults with overrides. */
export function rimOptions(
  innerShadow: boolean | Partial<RimOptions> | undefined,
  defaults: Readonly<RimOptions>,
): RimOptions | null {
  if (!innerShadow) return null
  return innerShadow === true ? { ...defaults } : { ...defaults, ...innerShadow }
}
