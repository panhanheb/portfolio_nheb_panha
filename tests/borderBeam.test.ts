// The BorderBeam wrapper's option rules (ported from the border-beam React component) and the
// vendored stylesheet generator they feed. The port was checked once against the package's
// own React output for every size, colour, theme and option set; these tests keep its rules.
import { describe, expect, it } from 'vitest'
import * as core from '../app/utils/borderBeam/core'
import {
  beamId,
  beamStrength,
  beamStyleOptions,
  ownBloomOnly,
  parseRadius,
  pulseGlowScale,
  resolveBeamTheme,
  type BeamSettings,
} from '../app/utils/borderBeam/options'
import type { BorderBeamSize } from '../app/utils/borderBeam/core'

const SIZES: BorderBeamSize[] = ['sm', 'md', 'line', 'pulse-inner', 'pulse-outside']
const base = (overrides: Partial<BeamSettings> = {}): BeamSettings => ({
  size: 'md',
  colorVariant: 'colorful',
  staticColors: false,
  hueRange: 30,
  glowSize: 1,
  ...overrides,
})

describe('border beam options', () => {
  it('resolves auto from the site theme and keeps an explicit theme', () => {
    expect(resolveBeamTheme('auto', true)).toBe('dark')
    expect(resolveBeamTheme('auto', false)).toBe('light')
    expect(resolveBeamTheme('dark', false)).toBe('dark')
    expect(resolveBeamTheme('light', true)).toBe('light')
  })

  it('makes ids that are valid in custom property and keyframe names', () => {
    for (const raw of ['v-0', 'v:1:2', '«r3»', 'a b.c']) expect(beamId(raw)).toMatch(/^beam-[\w-]+$/)
    expect(beamId('v:1')).toBe('beam-v-1')
  })

  it('clamps the strength to 0..1', () => {
    expect(beamStrength(0.7)).toBe(0.7)
    expect(beamStrength(-2)).toBe(0)
    expect(beamStrength(4)).toBe(1)
    expect(beamStrength(Number.NaN)).toBe(1)
  })

  it('takes the radius from the prop, then the wrapped element, then the preset', () => {
    expect(beamStyleOptions(base({ borderRadius: 4 }), 'dark', 'x', 8, core).borderRadius).toBe(4)
    expect(beamStyleOptions(base(), 'dark', 'x', 8, core).borderRadius).toBe(8)
    expect(beamStyleOptions(base(), 'dark', 'x', null, core).borderRadius).toBe(core.sizePresets.md.borderRadius)
  })

  it('applies the per-size defaults of the React component', () => {
    expect(beamStyleOptions(base(), 'dark', 'x', null, core).duration).toBe(1.96)
    expect(beamStyleOptions(base({ size: 'line' }), 'dark', 'x', null, core).duration).toBe(3.1)
    expect(beamStyleOptions(base({ size: 'pulse-inner' }), 'dark', 'x', null, core).duration).toBe(2.3)
    expect(beamStyleOptions(base({ duration: 5 }), 'dark', 'x', null, core).duration).toBe(5)
    // 'line' caps the hue swing; 'mono' never shifts hue.
    expect(beamStyleOptions(base({ size: 'line', hueRange: 40 }), 'dark', 'x', null, core).hueRange).toBe(13)
    expect(beamStyleOptions(base({ colorVariant: 'mono' }), 'dark', 'x', null, core).staticColors).toBe(true)
  })

  it('falls back to the theme preset for brightness and saturation', () => {
    const preset = core.sizeThemePresets.md.light
    const options = beamStyleOptions(base(), 'light', 'x', null, core)
    expect(options.saturation).toBe(preset.saturation)
    expect(options.brightness).toBe(preset.brightness ?? 1.3)
    expect(beamStyleOptions(base({ brightness: 2, saturation: 0.5 }), 'light', 'x', null, core)).toMatchObject({ brightness: 2, saturation: 0.5 })
  })

  it('scales the pulse-outside halo with the element, within limits', () => {
    expect(pulseGlowScale(350, 140)).toEqual({ x: 1, y: 1 })
    expect(pulseGlowScale(10, 10)).toEqual({ x: 0.35, y: 0.35 })
    expect(pulseGlowScale(5000, 5000)).toEqual({ x: 4, y: 4 })
  })

  it('reads only a positive computed radius', () => {
    expect(parseRadius('8px')).toBe(8)
    expect(parseRadius('0px')).toBeNull()
    expect(parseRadius('')).toBeNull()
  })
})

describe('border beam stylesheet', () => {
  it('scopes every rule and keyframe of every size to the instance id', () => {
    for (const size of SIZES) {
      for (const theme of ['dark', 'light'] as const) {
        const css = core.beamStyles(beamStyleOptions(base({ size }), theme, 'beam-t1', 8, core))
        expect(css).toContain('[data-beam="beam-t1"][data-paused]')
        expect(css).toContain('var(--beam-strength, 1)')
        for (const [, id] of css.matchAll(/\[data-beam="([^"]*)"\]/g)) expect(id).toBe('beam-t1')
        for (const [, name] of css.matchAll(/@keyframes ([\w-]+)/g)) expect(name.endsWith('-beam-t1')).toBe(true)
        expect(css).toContain(`@keyframes beam-fade-in-beam-t1`)
        expect(css).toContain(`@keyframes beam-fade-out-beam-t1`)
      }
    }
  })

  it('styles only its own bloom, so a beam nested in another keeps its look', () => {
    for (const size of SIZES) {
      for (const theme of ['dark', 'light'] as const) {
        const raw = core.beamStyles(beamStyleOptions(base({ size }), theme, 'beam-t1', 8, core))
        const css = ownBloomOnly(raw)
        expect(raw).toContain('"] [data-beam-bloom]')
        expect(css).not.toContain('] [data-beam-bloom]')
        expect(css).toContain('[data-beam="beam-t1"] > [data-beam-bloom]')
        // No other rule reaches past the wrapper's own children: every selector is the
        // wrapper itself, its pseudo-elements, or its bloom child.
        const selectors = css
          .replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
          .replace(/@property[^{]*\{[^{}]*\}/g, '')
          .replace(/@media[^{]*\{/g, '')
          .match(/[^{};]+(?=\{)/g) ?? []
        expect(selectors.length).toBeGreaterThan(5)
        for (const list of selectors) {
          for (const selector of list.split(',').map((s) => s.trim()).filter(Boolean)) {
            expect(selector).toMatch(/^\[data-beam="beam-t1"\](\[data-[\w-]+\])*(::(before|after)| > \[data-beam-bloom\])?$/)
          }
        }
      }
    }
  })

  it('drives only the pulse sizes from JS', () => {
    expect(core.beamPulseConfig('md', 'dark', 1.96, 30, false, 'x')).toBeNull()
    const pulse = core.beamPulseConfig('pulse-inner', 'dark', 2.3, 30, false, 'x')
    expect(pulse?.oscillators.length).toBeGreaterThan(0)
    expect(pulse?.oscillators.every((o) => o.prop.endsWith('-x'))).toBe(true)
    expect(core.beamPulseConfig('pulse-outside', 'light', 2.3, 30, true, 'x')?.hue).toBeNull()
  })
})
