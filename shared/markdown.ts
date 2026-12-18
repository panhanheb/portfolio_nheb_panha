import type { SkillHeading } from './skills'
import { DOC_INTERNAL_LINK } from './docs'
import { highlight, isShellLanguage, languageLabel } from './highlight'

/*
 * Small Markdown -> HTML renderer for SKILL.md files. Used by the server (skill pages) and
 * by the admin editor's live preview, so both show the same thing. It covers headings (with
 * ids and anchors), paragraphs, fenced code, tables, nested / ordered / task lists,
 * horizontal rules, **bold**, *italic*, `code`, [links](https://...) and
 * ![images](https://...).
 *
 * Safe for text written in the admin: raw HTML is escaped, never rendered; links only keep
 * http(s), mailto and #anchors, and images only https. Other links (repo paths) show as
 * plain text, since those files don't exist on the skills site.
 *
 * Docs mode (the docs site, doc.<domain>) adds, on top of that:
 *   - links between docs pages: [Installation](/flutter/installation)
 *   - highlighted code; shell blocks (bash, powershell...) are terminals with a prompt per command
 *   - blocks between ":::name" and ":::" lines:
 *       :::steps            an ordered list shown as numbered steps (a code block inside sits beside it)
 *       :::cards            "- :icon: [Title](/topic/page) Description" items shown as cards
 *       :::tip [Title]      also :::note, :::info, :::warning and :::danger callouts
 */

export interface RenderOptions {
  mode?: 'skill' | 'doc'
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Plain text of a heading (for ids and the table of contents). */
export const stripInline = (s: string) =>
  s
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .trim()

const slugify = (s: string) =>
  stripInline(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section'

/**
 * Inline Markdown: code spans first (their content is never formatted), then links, bold, italic.
 * Code spans, images and link tags wait in placeholders until the end, so bold and italic never
 * reach inside them: a "_" or "*" in a URL stays as it is. A link's label is still formatted.
 */
const inline = (text: string, doc = false): string => {
  const held: string[] = []
  const hold = (html: string) => `\u0000${held.push(html) - 1}\u0000`
  // eslint-disable-next-line no-control-regex
  let s = text.replace(/\u0000/g, '').replace(/`([^`]+)`/g, (_, code: string) => hold(`<code>${escapeHtml(code)}</code>`))
  s = escapeHtml(s)
  // Images before links, since ![alt](url) contains [alt](url).
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt: string, url: string) =>
    /^https:\/\//i.test(url) ? hold(`<img src="${url}" alt="${alt}" loading="lazy" decoding="async">`) : alt,
  )
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
    if (/^https?:\/\//i.test(url)) return `${hold(`<a href="${url}" target="_blank" rel="noopener noreferrer">`)}${label}</a>`
    if (/^(mailto:|#)/i.test(url)) return `${hold(`<a href="${url}">`)}${label}</a>`
    if (doc && DOC_INTERNAL_LINK.test(url)) return `${hold(`<a href="${url}" data-doc-link>`)}${label}</a>`
    return `<span class="repo-path">${label}</span>`
  })
  s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|[^\w*])\*([^*\s](?:[^*]*?[^*\s])?)\*(?![\w*])/g, '$1<em>$2</em>')
  s = s.replace(/(^|[^\w])_([^_\s](?:[^_]*?[^_\s])?)_(?!\w)/g, '$1<em>$2</em>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => held[Number(i)] ?? '')
}

const FENCE = /^\s*```\s*([\w+#.-]*)\s*$/
const FENCE_END = /^\s*```\s*$/
const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/

/**
 * Each line of `markdown` that is not inside a ``` code block, with its line number.
 * Use it to look for headings without matching `# comments` inside shell examples.
 */
export const proseLines = (markdown: string): { line: string; index: number }[] => {
  const result: { line: string; index: number }[] = []
  let inFence = false
  markdown.split('\n').forEach((line, index) => {
    if (inFence ? FENCE_END.test(line) : FENCE.test(line)) inFence = !inFence
    else if (!inFence) result.push({ line, index })
  })
  return result
}
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/

const isBlank = (l: string) => !l.trim()
const indentOf = (l: string) => l.match(/^\s*/)![0].length
const isOrdered = (marker: string) => /\d/.test(marker)

/** Split a table row on "|", ignoring pipes inside `code` and escaped \| pipes. */
const splitRow = (row: string): string[] => {
  let r = row.trim()
  if (r.startsWith('|')) r = r.slice(1)
  if (r.endsWith('|') && !r.endsWith('\\|')) r = r.slice(0, -1)
  const cells: string[] = []
  let cell = ''
  let inCode = false
  for (let k = 0; k < r.length; k++) {
    const ch = r[k]!
    if (ch === '\\' && r[k + 1] === '|') { cell += '|'; k++; continue }
    if (ch === '`') inCode = !inCode
    if (ch === '|' && !inCode) { cells.push(cell.trim()); cell = ''; continue }
    cell += ch
  }
  cells.push(cell.trim())
  return cells
}

const DIRECTIVE = /^\s*:::\s*([a-z]+)(?:\s+(.*?))?\s*$/
const DIRECTIVE_END = /^\s*:::\s*$/
const CALLOUTS: Record<string, [string, string]> = {
  note: ['Note', 'info'],
  info: ['Info', 'info'],
  tip: ['Tip', 'lightbulb'],
  warning: ['Warning', 'warning'],
  danger: ['Danger', 'dangerous'],
}
/** "- :layers: [Widgets](/flutter/widgets) The building blocks of Flutter UI." */
const CARD = /^\s*[-*+]\s+(?::([a-z0-9_]+):\s*)?\[([^\]]+)\]\(([^)\s]+)\)\s*(?:[-–—:]\s*)?(.*)$/

const codeBlock = (lang: string, code: string, doc: boolean) => {
  if (!doc) {
    // The Copy button works through a click listener on the page (pages/skills/[slug].vue).
    return (
      `<div class="code-block"><div class="code-head"><span>${escapeHtml(lang || 'text')}</span>` +
      `<button type="button" class="code-copy" aria-label="Copy code">Copy</button></div>` +
      `<pre><code>${escapeHtml(code)}</code></pre></div>`
    )
  }
  // Docs: the copy cell is handled by pages/docs/[topic]/[page].vue.
  const shell = isShellLanguage(lang)
  const label = shell ? `terminal · ${lang.toLowerCase()}` : languageLabel(lang).toLowerCase()
  return (
    `<div class="code-block${shell ? ' is-terminal' : ''}"${lang ? ` data-lang="${escapeHtml(lang.toLowerCase())}"` : ''}>` +
    `<div class="code-head"><span class="code-lang">${escapeHtml(label)}</span>` +
    `<button type="button" class="code-copy" aria-label="Copy code">copy</button></div>` +
    `<pre><code>${shell ? shellLines(code, lang) : highlight(code, lang)}</code></pre></div>`
  )
}

/**
 * Shell code, one span per line; command lines get a prompt ("$", or ">" for PowerShell and cmd)
 * drawn by CSS, so copying never includes it. Comments, blank lines and continuations of a
 * command don't. When some lines already start with "$ ", only those are commands (the rest is
 * output) and their "$ " is dropped, so a copied block runs as is.
 */
const shellLines = (code: string, lang: string) => {
  const lines = code.split('\n')
  const prompted = lines.some(l => /^\$ /.test(l))
  const comment = /^\s*(#|::|rem\s)/i
  let continued = false
  return lines
    .map((raw) => {
      let line = raw
      let command: boolean
      if (prompted) {
        command = /^\$ /.test(line)
        if (command) line = line.slice(2)
      } else {
        command = !continued && line.trim() !== '' && !comment.test(line)
      }
      continued = /[\\`^]\s*$/.test(line) && !comment.test(line)
      const html = highlight(line, lang)
      return command ? `<span class="code-line is-cmd">${html}</span>` : `<span class="code-line">${html}</span>`
    })
    .join('\n')
}

/** :::cards: one card per "- :icon: [Title](link) Description" item. */
const renderCards = (lines: string[]) => {
  const cards = lines
    .map(l => l.match(CARD))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m, k) => {
      const [, icon, label, url, text] = m
      const title = escapeHtml(stripInline(label!))
      const desc = text ? `<span class="doc-card-text">${escapeHtml(stripInline(text))}</span>` : ''
      const head =
        `<span class="doc-card-head"><span class="material-symbols-outlined doc-card-icon" aria-hidden="true">${icon || 'article'}</span>` +
        `<span class="material-symbols-outlined doc-card-arrow" aria-hidden="true">arrow_forward</span></span>` +
        `<span class="doc-card-title">${title}</span>${desc}`
      const href = escapeHtml(url!)
      if (DOC_INTERNAL_LINK.test(url!)) return `<a class="doc-card" data-tone="${k % 4}" href="${href}" data-doc-link>${head}</a>`
      if (/^https:\/\//i.test(url!)) return `<a class="doc-card" data-tone="${k % 4}" href="${href}" target="_blank" rel="noopener noreferrer">${head}</a>`
      return `<div class="doc-card" data-tone="${k % 4}">${head}</div>`
    })
  return cards.length ? `<div class="doc-cards">${cards.join('')}</div>` : ''
}

export const renderMarkdown = (markdown: string, options: RenderOptions = {}): { html: string; toc: SkillHeading[] } => {
  const doc = options.mode === 'doc'
  const toc: SkillHeading[] = []
  const usedIds = new Map<string, number>()

  const uniqueId = (text: string) => {
    const base = slugify(text)
    const n = usedIds.get(base) ?? 0
    usedIds.set(base, n + 1)
    return n ? `${base}-${n}` : base
  }

  /** Render a run of lines (the whole document, or the inside of a ::: block). */
  const renderBlock = (lines: string[]): string => {
    const out: string[] = []

    const startsTable = (i: number) => lines[i]!.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]!)
    const startsBlock = (i: number) => {
      const l = lines[i]!
      return FENCE.test(l) || HEADING.test(l) || HR.test(l) || LIST_ITEM.test(l) || startsTable(i) || (doc && (DIRECTIVE.test(l) || DIRECTIVE_END.test(l)))
    }

    /** One list (and any lists nested in its items), starting at line `start`. */
    const parseList = (start: number): [string, number] => {
      const first = lines[start]!.match(LIST_ITEM)!
      const indent = first[1]!.length
      const ordered = isOrdered(first[2]!)
      const startNumber = ordered ? parseInt(first[2]!, 10) : 1
      const items: string[] = []
      let i = start

      while (i < lines.length) {
        const line = lines[i]!
        if (isBlank(line)) {
          // A blank line ends the list unless another item of the same list follows.
          let j = i + 1
          while (j < lines.length && isBlank(lines[j]!)) j++
          const next = j < lines.length ? lines[j]!.match(LIST_ITEM) : null
          if (next && next[1]!.length === indent && isOrdered(next[2]!) === ordered) { i = j; continue }
          break
        }
        const m = line.match(LIST_ITEM)
        if (!m || m[1]!.length !== indent || isOrdered(m[2]!) !== ordered) break

        // The item: its first line, continuation lines, and nested lists.
        const text: string[] = [m[3]!]
        let nested = ''
        i++
        while (i < lines.length) {
          const l = lines[i]!
          if (isBlank(l)) {
            let j = i + 1
            while (j < lines.length && isBlank(lines[j]!)) j++
            if (j < lines.length && indentOf(lines[j]!) > indent && !FENCE.test(lines[j]!)) { i = j; continue }
            break
          }
          const sub = l.match(LIST_ITEM)
          if (sub && sub[1]!.length > indent) {
            const [html, next] = parseList(i)
            nested += html
            i = next
            continue
          }
          if (sub || startsBlock(i)) break
          text.push(l.trim()) // continuation line
          i++
        }

        let body = text.join(' ')
        const task = body.match(/^\[( |x|X)\]\s+(.*)$/)
        if (task) {
          body = task[2]!
          items.push(`<li class="task"><input type="checkbox" disabled${task[1] === ' ' ? '' : ' checked'}> ${inline(body, doc)}${nested}</li>`)
        } else {
          items.push(`<li>${inline(body, doc)}${nested}</li>`)
        }
      }

      const tag = ordered ? 'ol' : 'ul'
      const startAttr = ordered && startNumber !== 1 ? ` start="${startNumber}"` : ''
      return [`<${tag}${startAttr}>${items.join('')}</${tag}>`, i]
    }

    let i = 0
    while (i < lines.length) {
      const line = lines[i]!
      if (isBlank(line)) { i++; continue }

      const fence = line.match(FENCE)
      if (fence) {
        const lang = fence[1] ?? ''
        const body: string[] = []
        i++
        while (i < lines.length && !FENCE_END.test(lines[i]!)) body.push(lines[i++]!)
        i++ // closing fence
        out.push(codeBlock(lang, body.join('\n'), doc))
        continue
      }

      if (doc) {
        const directive = line.match(DIRECTIVE)
        if (directive) {
          // Collect the inside up to the matching ":::" (code fences and nested blocks included).
          const name = directive[1]!
          const title = directive[2] ?? ''
          const inner: string[] = []
          let depth = 0
          let inFence = false
          i++
          while (i < lines.length) {
            const l = lines[i]!
            if (inFence ? FENCE_END.test(l) : FENCE.test(l)) inFence = !inFence
            else if (!inFence && DIRECTIVE.test(l)) depth++
            else if (!inFence && DIRECTIVE_END.test(l)) {
              if (!depth) break
              depth--
            }
            inner.push(l)
            i++
          }
          i++ // closing :::
          if (name === 'steps') out.push(`<div class="doc-steps">${renderBlock(inner)}</div>`)
          else if (name === 'cards') out.push(renderCards(inner))
          else if (CALLOUTS[name]) {
            const [label, icon] = CALLOUTS[name]!
            out.push(
              `<div class="doc-callout" data-kind="${name}"><p class="doc-callout-title">` +
                `<span class="material-symbols-outlined" aria-hidden="true">${icon}</span>${title ? inline(title, true) : label}</p>` +
                `${renderBlock(inner)}</div>`,
            )
          } else out.push(renderBlock(inner))
          continue
        }
        // A stray closing ":::".
        if (DIRECTIVE_END.test(line)) { i++; continue }
      }

      const heading = line.match(HEADING)
      if (heading) {
        const level = heading[1]!.length
        const text = heading[2]!
        const id = uniqueId(text)
        if (level === 2 || level === 3) toc.push({ id, text: stripInline(text), level })
        out.push(`<h${level} id="${id}"><a class="heading-anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inline(text, doc)}</h${level}>`)
        i++
        continue
      }

      if (HR.test(line)) { out.push('<hr>'); i++; continue }

      if (startsTable(i)) {
        const header = splitRow(line)
        const aligns = splitRow(lines[i + 1]!).map((c) =>
          c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : '',
        )
        const align = (k: number) => (aligns[k] ? ` style="text-align:${aligns[k]}"` : '')
        i += 2
        const rows: string[][] = []
        while (i < lines.length && !isBlank(lines[i]!) && lines[i]!.includes('|')) rows.push(splitRow(lines[i++]!))
        const head = header.map((c, k) => `<th${align(k)}>${inline(c, doc)}</th>`).join('')
        const bodyRows = rows
          .map((r) => `<tr>${header.map((_, k) => `<td${align(k)}>${inline(r[k] ?? '', doc)}</td>`).join('')}</tr>`)
          .join('')
        out.push(`<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${bodyRows}</tbody></table></div>`)
        continue
      }

      if (LIST_ITEM.test(line)) {
        const [html, next] = parseList(i)
        out.push(html)
        i = next
        continue
      }

      const para = [line.trim()]
      i++
      while (i < lines.length && !isBlank(lines[i]!) && !startsBlock(i)) para.push(lines[i++]!.trim())
      out.push(`<p>${inline(para.join(' '), doc)}</p>`)
    }

    return out.join('\n')
  }

  const html = renderBlock(markdown.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').split('\n'))
  return { html, toc }
}
