// The MetalFx wrapper's option rules (ported from the metal-fx 2.0.11 React component) and the
// vendored engine's public parts that run without WebGL.
import { describe, expect, it } from 'vitest'
import * as core from '../app/utils/metalFx/core'
import { cornerRadius, metalKind, metalStrength, parseRadius, resolveMetalTheme, rimOptions } from '../app/utils/metalFx/options'
import { warmMetalShaders } from '../app/utils/metalFx/warm'

describe('metal options', () => {
  it('maps the variant to the engine shape', () => {
    expect(metalKind('button')).toBe('pill')
    expect(metalKind('circle')).toBe('circle')
  })

  it('resolves auto from the site theme and keeps an explicit theme', () => {
    expect(resolveMetalTheme('auto', true)).toBe('dark')
    expect(resolveMetalTheme('auto', false)).toBe('light')
    expect(resolveMetalTheme('light', true)).toBe('light')
    expect(resolveMetalTheme('dark', false)).toBe('dark')
  })

  it('clamps the strength to 0..1', () => {
    expect(metalStrength(0.4)).toBe(0.4)
    expect(metalStrength(-1)).toBe(0)
    expect(metalStrength(3)).toBe(1)
  })

  it('takes the radius from the prop, the child, then the wrapper, capped at half the short side', () => {
    expect(cornerRadius('pill', 120, 40, 8, 12, 4)).toBe(8)
    expect(cornerRadius('pill', 120, 40, undefined, 12, 4)).toBe(12)
    expect(cornerRadius('pill', 120, 40, undefined, null, 4)).toBe(4)
    // rounded-full (9999px) makes a pill; a circle is always half the short side.
    expect(cornerRadius('pill', 120, 40, undefined, 9999, 0)).toBe(20)
    expect(cornerRadius('circle', 36, 36, 4, 4, 4)).toBe(18)
  })

  it('reads only a positive radius', () => {
    expect(parseRadius('14px')).toBe(14)
    expect(parseRadius('0px')).toBeNull()
    expect(parseRadius('')).toBeNull()
  })

  it('builds the inner-shadow rim from the defaults', () => {
    expect(rimOptions(false, core.RIM_DEFAULTS)).toBeNull()
    expect(rimOptions(undefined, core.RIM_DEFAULTS)).toBeNull()
    expect(rimOptions(true, core.RIM_DEFAULTS)).toEqual(core.RIM_DEFAULTS)
    expect(rimOptions({ alpha: 0.5 }, core.RIM_DEFAULTS)).toEqual({ ...core.RIM_DEFAULTS, alpha: 0.5 })
  })
})

describe('metal engine', () => {
  it('ships the three presets, each with a dark and a light tuning', () => {
    expect(Object.keys(core.PRESETS).sort()).toEqual(['chromatic', 'gold', 'silver'])
    for (const preset of Object.values(core.PRESETS)) expect(Object.keys(preset.modes).sort()).toEqual(['dark', 'light'])
  })

  it('reports no support without a DOM, so the wrapper keeps the plain child', () => {
    expect(core.isMetalFxSupported()).toBe(false)
  })

  it('exports the shader sources the background compile warms', () => {
    expect(core.VERTEX_SHADER.startsWith('#version 300 es')).toBe(true)
    expect(core.FRAGMENT_SHADER.startsWith('#version 300 es')).toBe(true)
    expect(core.FRAGMENT_SHADER).toContain('fragColor')
  })

  it('holds the metal back when no GL context can be made', async () => {
    expect(await warmMetalShaders(core.VERTEX_SHADER, core.FRAGMENT_SHADER)).toBe(false)
  })
})
