import { describe, expect, it } from 'vitest'
import { isSharePath, normalizeSharePath, shareImageUrl } from '#shared/shareImage'

describe('link-preview screenshots', () => {
  it('points each page at its own screenshot', () => {
    expect(shareImageUrl('https://nhebpanha.cyou', '/')).toBe('https://nhebpanha.cyou/_og.jpg')
    expect(shareImageUrl('https://nhebpanha.cyou', '')).toBe('https://nhebpanha.cyou/_og.jpg')
    expect(shareImageUrl('https://km.nhebpanha.cyou', '/about/')).toBe('https://km.nhebpanha.cyou/_og.jpg?path=/about')
    expect(shareImageUrl('https://doc.nhebpanha.cyou', '/flutter/setup')).toBe('https://doc.nhebpanha.cyou/_og.jpg?path=/flutter/setup')
    // Anything that would break out of the query value is encoded.
    expect(shareImageUrl('https://x.dev', '/a b&c=d')).toBe('https://x.dev/_og.jpg?path=/a%20b%26c%3Dd')
  })

  it('normalizes paths, so a page has one cache entry', () => {
    expect(normalizeSharePath('')).toBe('/')
    expect(normalizeSharePath('//about//')).toBe('/about')
    expect(normalizeSharePath('/search?q=x#top')).toBe('/search')
  })

  it('only captures plain paths on the site', () => {
    for (const ok of ['/', '/about', '/flutter/setup', '/nuxt-development', '/caf%C3%A9']) expect(isSharePath(ok), ok).toBe(true)
    for (const bad of ['about', '//evil.dev', '/\\evil.dev', 'https://evil.dev', '/a/../admin', '/a b', '/a?x=1', '/a#b', `/${'a'.repeat(200)}`]) {
      expect(isSharePath(bad), bad).toBe(false)
    }
  })
})
