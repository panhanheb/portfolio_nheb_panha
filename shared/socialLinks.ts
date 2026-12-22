/**
 * Chat links built from the profile (footer buttons).
 * Each returns '' when the value can't be turned into a working link, so the button is hidden.
 */

/** "panhanheb", "@panhanheb" or "t.me/panhanheb" -> https://t.me/panhanheb */
export const telegramUrl = (value: string | undefined): string => {
  const name = (value ?? '').trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^(?:www\.)?(?:t|telegram)\.me\//i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '')
  return /^\w{4,32}$/.test(name) ? `https://t.me/${name}` : ''
}

/**
 * A Facebook link that names one account: facebook.com/<name> or facebook.com/profile.php?id=<id>.
 * Share links, groups, posts and other sites give null.
 */
const parseFacebook = (value: string | undefined): { href: string; id: string } | null => {
  const raw = (value ?? '').trim()
  if (!raw) return null
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return null
  }
  if (!/(?:^|\.)(?:facebook\.com|fb\.com)$/i.test(url.hostname)) return null
  url.protocol = 'https:'
  const [first, ...rest] = url.pathname.split('/').filter(Boolean)
  if (first === 'profile.php') {
    const id = url.searchParams.get('id') ?? ''
    return /^\d+$/.test(id) ? { href: url.href, id } : null
  }
  if (!first || rest.length || !/^[\w.-]+$/.test(first) || /\.php$/i.test(first)) return null
  if (/^(?:share|sharer|people|pages|groups|events|watch|reel|photo|marketplace|gaming)$/i.test(first)) return null
  return { href: url.href, id: first }
}

/** The profile's Facebook link over https, or '' if it isn't a profile or page link. */
export const facebookUrl = (value: string | undefined): string => parseFacebook(value)?.href ?? ''

/** Messenger chat with the same account: https://m.me/<name or id> */
export const messengerUrl = (value: string | undefined): string => {
  const fb = parseFacebook(value)
  return fb ? `https://m.me/${fb.id}` : ''
}
