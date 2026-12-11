import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildBundledDocs, checkDocTopic, docInternalLinks, docReadingMinutes, parseDocFile } from '#shared/docs'
import { proseLines, renderMarkdown } from '#shared/markdown'
import { highlight } from '#shared/highlight'

const ROOT = join(__dirname, '..', 'content', 'docs')
const manifest = JSON.parse(readFileSync(join(ROOT, 'docs.json'), 'utf8'))
const read = (topic: string, page: string) => {
  const file = join(ROOT, topic, `${page}.md`)
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}
const bundled = buildBundledDocs(manifest, read)
const pages = bundled.topics.flatMap(t => t.pages.map((p, i) => ({ topic: t, page: p, overview: i === 0 })))

/** The ":::name" blocks of a body, outside code fences: names in order and whether they all close. */
const directives = (body: string) => {
  const names: string[] = []
  let depth = 0
  for (const { line } of proseLines(body)) {
    const open = line.match(/^\s*:::\s*([a-z]+)/)
    if (open) { names.push(open[1]!); depth++ }
    else if (/^\s*:::\s*$/.test(line)) depth--
  }
  return { names, balanced: depth === 0 }
}

describe('bundled docs (content/docs)', () => {
  it('reads every topic and page listed in docs.json', () => {
    expect(bundled.issues).toEqual([])
    expect(bundled.topics.length).toBeGreaterThan(0)
    for (const t of bundled.topics) expect(t.pages.length, t.slug).toBeGreaterThan(0)
  })

  it('has a title, a summary and sections on every page', () => {
    for (const { topic, page } of pages) {
      const where = `${topic.slug}/${page.slug}.md`
      expect(page.title, where).not.toBe('')
      expect(page.summary.length, `${where}: summary`).toBeGreaterThan(20)
      expect(page.summary.length, `${where}: summary`).toBeLessThanOrEqual(300)
      expect(proseLines(page.body).some(({ line }) => /^#\s/.test(line)), `${where}: no "# " heading in the body`).toBe(false)
      expect(proseLines(page.body).filter(({ line }) => /^##\s/.test(line)).length, `${where}: "## " sections`).toBeGreaterThanOrEqual(2)
    }
  })

  it('links only to pages that exist', () => {
    const known = new Set(bundled.topics.flatMap(t => [`/${t.slug}`, ...t.pages.map(p => `/${t.slug}/${p.slug}`)]))
    for (const { topic, page } of pages) {
      for (const link of docInternalLinks(page.body)) expect(known.has(link), `${topic.slug}/${page.slug}.md links to ${link}`).toBe(true)
    }
  })

  it('uses only known, closed ::: blocks, valid cards and named code languages', () => {
    for (const { topic, page, overview } of pages) {
      const where = `${topic.slug}/${page.slug}.md`
      const { names, balanced } = directives(page.body)
      expect(balanced, `${where}: every ::: block is closed`).toBe(true)
      for (const name of names) expect(['steps', 'cards', 'note', 'info', 'tip', 'warning', 'danger'], `${where}: :::${name}`).toContain(name)
      if (overview && topic.pages.length > 1) expect(names, `${where}: the overview links to the topic's pages with :::cards`).toContain('cards')

      const { html } = renderMarkdown(page.body, { mode: 'doc' })
      expect(html, `${where}: no ":::" left in the output`).not.toMatch(/(^|>)\s*:::/m)
      // Every list item inside :::cards became a card.
      for (const block of page.body.matchAll(/^:::cards\n([\s\S]*?)^:::$/gm)) {
        const items = block[1]!.split('\n').filter(l => /^\s*[-*+]\s/.test(l)).length
        const cards = renderMarkdown(`:::cards\n${block[1]}:::`, { mode: 'doc' }).html.match(/class="doc-card"/g)?.length ?? 0
        expect(cards, `${where}: cards`).toBe(items)
      }
      for (const m of page.body.matchAll(/^\s*```(.*)$/gm)) {
        // Opening fences name a language; closing fences are bare.
        if (m[1]!.trim()) expect(m[1]!.trim(), where).toMatch(/^[\w+#.-]+$/)
      }
      const fences = page.body.match(/^\s*```/gm)?.length ?? 0
      expect(fences % 2, `${where}: code fences are closed`).toBe(0)
      const opening = [...page.body.matchAll(/^\s*```(.*)$/gm)].filter((_, k) => k % 2 === 0)
      for (const o of opening) expect(o[1]!.trim(), `${where}: every code block names its language`).not.toBe('')
    }
  })
})

describe('docs: model', () => {
  it('reads frontmatter, or a "# Title" line', () => {
    expect(parseDocFile('---\ntitle: "Install"\nsummary: Get set up.\n---\n\nText.\n')).toEqual({ title: 'Install', summary: 'Get set up.', body: 'Text.\n' })
    expect(parseDocFile('# Widgets\n\nAll about widgets.\n')).toEqual({ title: 'Widgets', summary: '', body: 'All about widgets.\n' })
  })

  it('checks topics', () => {
    const ok = { slug: 'flutter', title: 'Flutter', description: '', section: 'Frameworks', icon: 'logos:flutter', tags: [], related: [], coverImage: null }
    expect(checkDocTopic(ok)).toEqual([])
    expect(checkDocTopic({ ...ok, slug: 'Bad Slug' }).join()).toMatch(/slug/)
    expect(checkDocTopic({ ...ok, icon: '<svg>' }).join()).toMatch(/Icon/)
    expect(checkDocTopic({ ...ok, related: ['flutter'] }).join()).toMatch(/itself/)
    expect(checkDocTopic({ ...ok, coverImage: 'javascript:alert(1)' }).join()).toMatch(/https/)
  })

  it('reports missing pages and unknown related topics instead of failing', () => {
    const result = buildBundledDocs(
      { topics: [{ slug: 'a', title: 'A', section: 'S', related: ['nope'], pages: ['one', 'two'] }] },
      (_t, p) => (p === 'one' ? '---\ntitle: One\n---\n\nHi.\n' : null),
    )
    expect(result.topics[0]!.pages.map(p => p.slug)).toEqual(['one'])
    expect(result.topics[0]!.related).toEqual([])
    expect(result.issues.join(' ')).toMatch(/two\.md is missing.*related topics not found: nope/)
  })
})

describe('docs: rendering', () => {
  const render = (md: string) => renderMarkdown(md, { mode: 'doc' }).html

  it('links between docs pages, and nowhere unsafe', () => {
    expect(render('[Install](/flutter/installation#run)')).toContain('<a href="/flutter/installation#run" data-doc-link>Install</a>')
    expect(render('[x](javascript:alert(1))')).not.toContain('href')
    expect(render('[x](//evil.example)')).not.toContain('href')
    // Skill pages keep repo paths as plain text.
    expect(renderMarkdown('[Install](/flutter/installation)').html).not.toContain('href')
  })

  it('renders steps, cards and callouts', () => {
    const steps = render(':::steps\n1. **Install**\n   Get the SDK.\n\n```bash\nflutter run\n```\n:::')
    expect(steps).toMatch(/^<div class="doc-steps"><ol><li><strong>Install<\/strong> Get the SDK\.<\/li><\/ol>\n<div class="code-block is-terminal"/)
    const cards = render(':::cards\n- :layers: [Widgets](/flutter/widgets) The building blocks.\n- [Site](https://flutter.dev)\n- [Bad](javascript:x)\n:::')
    expect(cards).toContain('<a class="doc-card" data-tone="0" href="/flutter/widgets" data-doc-link>')
    expect(cards).toContain('target="_blank"')
    expect(cards).toContain('<div class="doc-card" data-tone="2">')
    expect(render(':::warning Keep <secrets> out\nText.\n:::')).toContain('Keep &lt;secrets&gt; out')
    expect(render(':::tip\nA :::\n:::\nAfter')).toMatch(/<\/div>\n<p>After<\/p>$/)
  })

  it('gives shell commands a prompt, but not comments, continuations or output', () => {
    const html = render('```bash\n# Create\nflutter create my_app \\\n  --org dev.panha\n\ncd my_app\n```')
    expect(html).toContain('<span class="code-lang">terminal · bash</span>')
    expect(html).toContain('<span class="code-line"><span class="tok-comment"># Create</span></span>')
    expect(html).toContain('<span class="code-line is-cmd">flutter create my_app \\</span>\n<span class="code-line">  --org dev.panha</span>')
    expect(html).toContain('<span class="code-line is-cmd"><span class="tok-keyword">cd</span> my_app</span>')
    // Blocks that already have "$ " prompts: only those lines are commands, and the "$ " goes.
    const shown = render('```console\n$ flutter --version\nFlutter 3.38.0\n```')
    expect(shown).toContain('<span class="code-line is-cmd">flutter --version</span>')
    expect(shown).toContain('<span class="code-line">Flutter <span class="tok-number">3.38.0</span></span>')
    expect(render('```dart\nvoid main() {}\n```')).not.toContain('code-line')
  })

  it('estimates reading time from the body', () => {
    expect(docReadingMinutes('word '.repeat(10))).toBe(1)
    expect(docReadingMinutes('word '.repeat(1100))).toBe(5)
    expect(docReadingMinutes('--- ``` | |')).toBe(1)
  })

  it('keeps nested blocks and code fences inside a block together', () => {
    const html = render(':::steps\n1. **A**\n   x\n\n```bash\n:::\necho hi\n```\n:::\n\nAfter.')
    expect(html).toContain('<span class="tok-keyword">echo</span> hi')
    expect(html).toMatch(/<\/div><\/div>\n<p>After\.<\/p>$/)
  })
})

describe('docs: highlighting', () => {
  it('escapes everything and marks tokens', () => {
    expect(highlight('<script>alert(1)</script>', 'html')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(highlight('final name = "<b>"; // note', 'dart')).toBe(
      '<span class="tok-keyword">final</span> name = <span class="tok-string">&quot;&lt;b&gt;&quot;</span>; <span class="tok-comment">// note</span>',
    )
    expect(highlight('# Create\nflutter create my_app', 'bash')).toBe('<span class="tok-comment"># Create</span>\nflutter create my_app')
    expect(highlight("echo don't", 'bash')).toBe(`<span class="tok-keyword">echo</span> don't`)
    expect(highlight('select * from t -- all', 'sql')).toBe(
      '<span class="tok-keyword">select</span> * <span class="tok-keyword">from</span> t <span class="tok-comment">-- all</span>',
    )
    expect(highlight('x <y>', 'unknown')).toBe('x &lt;y&gt;')
  })
})

describe('docs: database setup SQL', () => {
  const lf = (s: string) => s.replace(/\r\n/g, '\n').trim()
  const schema = lf(readFileSync(join(__dirname, '..', 'supabase_schema.sql'), 'utf8'))
  const setup = lf(readFileSync(join(__dirname, '..', 'app', 'assets', 'sql', 'docs.sql'), 'utf8'))

  it('copies section 13 of supabase_schema.sql exactly (the admin "Copy SQL" button)', () => {
    expect(setup.startsWith('-- ===')).toBe(true)
    expect(setup).toContain('13. DOCS')
    expect(schema.includes(setup), 'app/assets/sql/docs.sql differs from section 13 of supabase_schema.sql').toBe(true)
  })

  it('only touches the docs tables', () => {
    expect(setup).not.toMatch(/@|admin_users|DROP TABLE|TRUNCATE|DELETE FROM/i)
  })
})
