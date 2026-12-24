// The VoiceBeam wrapper's option rules (ported from the voice-glow React component), the
// vendored stylesheet they feed, and the two additions: the thinking sweep and the typing
// meter the chat input uses. The port was checked once against the package's own React
// output for every type, colour, theme and a spread of tuning props; these tests keep it.
import { describe, expect, it } from 'vitest'
import * as core from '../app/utils/voiceGlow/core'
import {
  approach,
  parseRadius,
  processingMotion,
  resolveVoiceTheme,
  turbulenceFrequency,
  typingLevel,
  voiceId,
  voiceOptions,
  type VoiceEnvironment,
  type VoiceSettings,
} from '../app/utils/voiceGlow/options'

const env = (overrides: Partial<VoiceEnvironment> = {}): VoiceEnvironment => ({
  theme: 'dark',
  detectedRadius: null,
  area: 0,
  reducedMotion: false,
  ...overrides,
})
const settings = (overrides: Partial<VoiceSettings> = {}): VoiceSettings => ({
  type: 'default',
  colorVariant: 'colorful',
  ...overrides,
})

describe('voice glow options', () => {
  it('resolves auto from the site theme and makes safe ids', () => {
    expect(resolveVoiceTheme('auto', true)).toBe('dark')
    expect(resolveVoiceTheme('auto', false)).toBe('light')
    expect(resolveVoiceTheme('light', true)).toBe('light')
    expect(voiceId('v:0:3')).toBe('voice-v-0-3')
  })

  it('takes the radius from the prop, then the wrapped element, then the default', () => {
    expect(voiceOptions('x', settings({ borderRadius: 4 }), env({ detectedRadius: 12 }), core).style.borderRadius).toBe(4)
    expect(voiceOptions('x', settings(), env({ detectedRadius: 12 }), core).style.borderRadius).toBe(12)
    expect(voiceOptions('x', settings(), env(), core).style.borderRadius).toBe(core.defaultRadius)
  })

  it('scales the geometry with `scale` and clamps the input chain', () => {
    const base = voiceOptions('x', settings(), env(), core).driver
    const scaled = voiceOptions('x', settings({ scale: 2 }), env(), core).driver
    expect(scaled.flow).toBeCloseTo((base.flow as number) * 2)
    expect(scaled.bend).toBeCloseTo((base.bend as number) * 2)
    const clamped = voiceOptions('x', settings({ threshold: 5, sensitivity: -1, idle: 3, strength: 4 }), env(), core)
    expect(clamped.driver.threshold).toBe(0.95)
    expect(clamped.driver.sensitivity).toBe(0)
    expect(clamped.driver.idle).toBe(1)
    expect(clamped.strength).toBe(1)
  })

  it('never shifts hue for mono, and fills custom colours into the palette slots', () => {
    expect(voiceOptions('x', settings({ colorVariant: 'mono' }), env(), core).driver.staticColors).toBe(true)
    const custom = voiceOptions('x', settings({ colors: ['#ff0000'], bandColors: { core: '#00ff00' } }), env(), core).driver
    expect(custom.palette[0]).toEqual([255, 0, 0])
    expect(custom.bandColors.core).toBe('0, 255, 0')
    expect(custom.bandColors.mid).toBe(core.bandColorDefaults.dark.mid)
  })

  it('drops the distortion on large elements in Safari only', () => {
    const big = env({ area: core.distortionAreaLimit + 1 })
    expect(voiceOptions('x', settings(), big, core).distortion).toBeGreaterThan(0)
    const safari = { ...core, isWebKitOnly: true }
    expect(voiceOptions('x', settings(), big, safari).distortion).toBe(0)
    expect(voiceOptions('x', settings(), env({ area: 100 }), safari).distortion).toBeGreaterThan(0)
  })

  it('writes the turbulence frequency and reads only a positive radius', () => {
    expect(turbulenceFrequency(2)).toBe('0.0240 0.1000')
    expect(parseRadius('12px')).toBe(12)
    expect(parseRadius('0px')).toBeNull()
  })
})

describe('voice glow stylesheet', () => {
  it('scopes every rule and keyframe of every type and theme to the instance id', () => {
    for (const type of ['default', 'pill', 'mobile'] as const) {
      for (const theme of ['dark', 'light'] as const) {
        const css = core.voiceStyles(voiceOptions('voice-t1', settings({ type }), env({ theme, detectedRadius: 12 }), core).style)
        expect(css).toContain('[data-voice-beam="voice-t1"]')
        for (const [, id] of css.matchAll(/\[data-voice-beam="([^"]*)"\]/g)) expect(id).toBe('voice-t1')
        for (const [, name] of css.matchAll(/@keyframes ([\w-]+)/g)) expect(name.endsWith('-voice-t1')).toBe(true)
        expect(css).toContain('@keyframes vb-fade-in-voice-t1')
        expect(css).toContain('@keyframes vb-fade-out-voice-t1')
      }
    }
  })
})

describe('thinking sweep and typing meter', () => {
  it('sweeps from one side to the other and back over a period', () => {
    expect(processingMotion(0, 1)).toBeNull()
    expect(processingMotion(1, 0)?.offset).toBeCloseTo(-0.7)
    expect(processingMotion(1, 1.2, 2.4)?.offset).toBeCloseTo(0.7)
    expect(processingMotion(1, 2.4, 2.4)?.offset).toBeCloseTo(-0.7)
    expect(processingMotion(0.5, 0)).toMatchObject({ gather: 0.5, heldLevel: 0.55 })
  })

  it('eases toward a target without overshooting', () => {
    expect(approach(0, 1, 3, 0.1)).toBeCloseTo(0.3)
    expect(approach(0.9, 1, 3, 0.1)).toBe(1)
    expect(approach(0.2, 0, 3, 0.1)).toBe(0)
  })

  it('lets a key press settle back to silence', () => {
    expect(typingLevel(0.35, 0)).toBe(0.35)
    expect(typingLevel(0.35, 300)).toBeCloseTo(0.175)
    expect(typingLevel(0.35, 600)).toBe(0)
    expect(typingLevel(0.35, 5000)).toBe(0)
  })
})
