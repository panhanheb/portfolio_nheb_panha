/*
 * Links in chatbot messages. The chat window turns them into real links (without v-html) and
 * the server uses the same pattern to drop links the AI made up (server/utils/chatKnowledge.ts).
 */

/** http(s) URLs and email addresses. URLs stop at spaces, quotes, brackets and Khmer text. */
export const CHAT_LINK_PATTERN = /https?:\/\/[^\s<>"'`\u1780-\u17FF\u19E0-\u19FF]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g

/** Punctuation that ends a sentence rather than the link: "see https://example.com." */
const TRAILING = /[.,;:!?)\]}*_~]+$/

export interface ChatTextPart {
  text: string
  /** Set for links: https://... or mailto:... */
  href?: string
}

/** Splits a link found by CHAT_LINK_PATTERN from the punctuation after it. */
export const trimLink = (match: string): { link: string; rest: string } => {
  const rest = match.match(TRAILING)?.[0] ?? ''
  return { link: rest ? match.slice(0, -rest.length) : match, rest }
}

/** Text and links, in order, for rendering a message. */
export const splitChatLinks = (text: string): ChatTextPart[] => {
  const parts: ChatTextPart[] = []
  let last = 0
  const push = (part: ChatTextPart) => {
    const prev = parts[parts.length - 1]
    if (!part.href && prev && !prev.href) prev.text += part.text
    else if (part.text) parts.push(part)
  }
  for (const m of text.matchAll(CHAT_LINK_PATTERN)) {
    const { link, rest } = trimLink(m[0])
    push({ text: text.slice(last, m.index) })
    if (link.includes('@') && !link.startsWith('http')) push({ text: link, href: `mailto:${link}` })
    else if (/^https?:\/\/[^/]+\.[^/]+/.test(link)) push({ text: link, href: link })
    else push({ text: link })
    push({ text: rest })
    last = m.index! + m[0].length
  }
  push({ text: text.slice(last) })
  return parts
}
