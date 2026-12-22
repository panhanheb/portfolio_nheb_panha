import { describe, expect, it } from 'vitest'
import { facebookUrl, messengerUrl, telegramUrl } from '#shared/socialLinks'

describe('footer social links', () => {
  it('builds a Telegram link from a username, @name or t.me link', () => {
    for (const value of ['panhanheb', '@panhanheb', ' t.me/panhanheb ', 'https://t.me/panhanheb/', 'https://telegram.me/panhanheb']) {
      expect(telegramUrl(value)).toBe('https://t.me/panhanheb')
    }
    for (const value of ['', undefined, 'not a name', 'https://example.com/panhanheb', 'ab']) {
      expect(telegramUrl(value)).toBe('')
    }
  })

  it('keeps Facebook profile and page links and makes the Messenger link from them', () => {
    expect(facebookUrl('https://www.facebook.com/panha.nheb')).toBe('https://www.facebook.com/panha.nheb')
    expect(messengerUrl('https://www.facebook.com/panha.nheb')).toBe('https://m.me/panha.nheb')

    expect(facebookUrl('facebook.com/panha.nheb/')).toBe('https://facebook.com/panha.nheb/')
    expect(messengerUrl('http://m.facebook.com/panha.nheb?mibextid=abc')).toBe('https://m.me/panha.nheb')

    expect(facebookUrl('https://www.facebook.com/profile.php?id=100012345678901')).toBe('https://www.facebook.com/profile.php?id=100012345678901')
    expect(messengerUrl('https://www.facebook.com/profile.php?id=100012345678901')).toBe('https://m.me/100012345678901')
  })

  it('hides Facebook and Messenger for links that do not name one account', () => {
    for (const value of [
      '',
      undefined,
      'https://www.facebook.com/',
      'https://www.facebook.com/share/1AbCdEf/',
      'https://www.facebook.com/groups/flutterdev',
      'https://www.facebook.com/panha.nheb/posts/123',
      'https://www.facebook.com/profile.php',
      'https://example.com/panha.nheb',
      'https://facebook.com.evil.example/panha',
      'not a link at all',
    ]) {
      expect(facebookUrl(value)).toBe('')
      expect(messengerUrl(value)).toBe('')
    }
  })
})
