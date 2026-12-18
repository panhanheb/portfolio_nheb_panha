import { describe, expect, it } from 'vitest'
import { canonicalRedirect } from '#shared/canonicalUrl'

describe('canonical URL redirect', () => {
  it('sends www to the bare domain over https, keeping path and query', () => {
    expect(canonicalRedirect('https://www.nhebpanha.cyou/')).toBe('https://nhebpanha.cyou/')
    expect(canonicalRedirect('https://www.nhebpanha.cyou/about?x=1#top')).toBe('https://nhebpanha.cyou/about?x=1#top')
    expect(canonicalRedirect('http://WWW.nhebpanha.cyou/services')).toBe('https://nhebpanha.cyou/services')
    expect(canonicalRedirect('https://www.km.nhebpanha.cyou/about')).toBe('https://km.nhebpanha.cyou/about')
  })

  it('upgrades plain http on every site', () => {
    expect(canonicalRedirect('http://nhebpanha.cyou/about')).toBe('https://nhebpanha.cyou/about')
    expect(canonicalRedirect('http://skill.nhebpanha.cyou/flutter-development')).toBe('https://skill.nhebpanha.cyou/flutter-development')
    expect(canonicalRedirect('http://nhebpanha.cyou:8080/x')).toBe('https://nhebpanha.cyou/x')
  })

  it('leaves canonical URLs and local development alone', () => {
    for (const href of [
      'https://nhebpanha.cyou/',
      'https://km.nhebpanha.cyou/about',
      'https://skill.nhebpanha.cyou/api/skills?q=a',
      'https://doc.nhebpanha.cyou/flutter',
      'http://localhost:3000/',
      'http://skill.localhost:3000/',
      'http://127.0.0.1:8788/about',
      'http://[::1]:3000/',
      'not a url',
    ]) expect(canonicalRedirect(href)).toBeNull()
  })
})
