// Types for the vendored border-beam 1.4.1 generator in core.js. The names and shapes
// follow the package's own index.d.ts.

export type BorderBeamSize = 'sm' | 'md' | 'line' | 'pulse-outside' | 'pulse-inner'

export type BorderBeamColorVariant =
  | 'colorful'
  | 'mono'
  | 'ocean'
  | 'sunset'
  | 'forest'
  | 'candy'
  | 'ice'
  | 'gold'

export type BeamTheme = 'dark' | 'light'

export interface SizeConfig {
  borderRadius: number
  borderWidth: number
  width?: number
  height?: number
}

export interface ThemeColors {
  strokeOpacity: number
  innerOpacity: number
  bloomOpacity: number
  innerShadow: string
  saturation: number
  /** Per-type default brightness (used by the pulse types). Falls back to 1.3. */
  brightness?: number
  /** Opacity of the 1px hairline used by 'pulse-outside'. Falls back to 0. */
  hairlineOpacity?: number
}

/** Everything the stylesheet is built from; the React component computed these from its props. */
export interface BeamStyleOptions {
  id: string
  borderRadius: number
  borderWidth: number
  duration: number
  strokeOpacity: number
  innerOpacity: number
  bloomOpacity: number
  innerShadow: string
  size: BorderBeamSize
  colorVariant: BorderBeamColorVariant
  staticColors: boolean
  brightness: number
  saturation: number
  hueRange: number
  theme: BeamTheme
  hairlineOpacity: number | undefined
  glowSize: number
}

export interface BeamOscillator {
  prop: string
  a: number
  b: number
  period: number
  delay: number
  unit: '' | 'px'
}

export interface BeamPulseConfig {
  oscillators: BeamOscillator[]
  hue: { prop: string, range: number, period: number, continuous: boolean } | null
}

/** Builds the stylesheet for one beam instance; every selector is scoped to `[data-beam="<id>"]`. */
export declare function beamStyles(options: BeamStyleOptions): string

/** The oscillators that drive a pulse type, or null for the rotating types. */
export declare function beamPulseConfig(
  size: BorderBeamSize,
  theme: BeamTheme,
  duration: number,
  hueRange: number,
  staticColors: boolean,
  id: string,
): BeamPulseConfig | null

/** Adds an element to the shared 30 fps pulse loop; returns the function that removes it. */
export declare function runBeamPulse(el: HTMLElement, config: BeamPulseConfig): () => void

export declare const sizePresets: Record<BorderBeamSize, SizeConfig>
export declare const sizeThemePresets: Record<BorderBeamSize, Record<BeamTheme, ThemeColors>>
export declare const themeColors: Record<BeamTheme, ThemeColors>
