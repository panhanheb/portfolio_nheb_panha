import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkDocTopic, docReadingMinutes, parseDocFile } from '#shared/docs'
import { renderMarkdown } from '#shared/markdown'
import { highlight } from '#shared/highlight'
import { docPageDetail, docsIndex, searchDocs, type DocsData } from '../server/utils/docsCore'

describe('docs: what the site shows', () => {
  const topic = (slug: string, pages: string[]) => ({
    slug,
    title: slug.toUpperCase(),
    description: '',
    section: 'Frameworks',
    icon: 'description',
    tags: [],
    related: [],
    coverImage: null,
    pages: pages.map(p => ({ slug: p, title: p, summary: '', body: `## ${p}\n\nText about ${p}.\n`, updatedAt: null })),
  })

  it('is empty until a page is published (no docs ship with the code)', () => {
    const none: DocsData = { topics: [] }
    expect(docsIndex(none)).toEqual({ sections: [] })
    expect(docPageDetail(none, 'flutter', 'installation')).toBeNull()
    expect(searchDocs(none, 'flutter')).toEqual([])
  })

  it('leaves out topics without published pages', () => {
    const data: DocsData = { topics: [topic('empty', []), topic('flutter', ['overview', 'installation'])] }
    expect(docsIndex(data).sections.flatMap(s => s.topics.map(t => t.slug))).toEqual(['flutter'])
    expect(docPageDetail(data, 'empty', 'overview')).toBeNull()
    expect(docPageDetail(data, 'flutter', 'installation')?.prev?.page).toBe('overview')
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

  it('leaves "_" and "*" inside link and image URLs alone', () => {
    const html = renderMarkdown('See [a](https://x.dev/_y_/*z*), ![b _c_](https://x.dev/_d_.png) and [**bold**](https://x.dev).').html
    expect(html).toContain('<a href="https://x.dev/_y_/*z*" target="_blank" rel="noopener noreferrer">a</a>')
    expect(html).toContain('<img src="https://x.dev/_d_.png" alt="b _c_" loading="lazy" decoding="async">')
    expect(html).toContain('<a href="https://x.dev" target="_blank" rel="noopener noreferrer"><strong>bold</strong></a>')
    expect(render('[Page](/flutter/setup#_x_)')).toContain('<a href="/flutter/setup#_x_" data-doc-link>Page</a>')
    // A NUL in the text can't reach into the placeholders.
    expect(renderMarkdown('`a` \u00000\u0000').html).toBe('<p><code>a</code> 0</p>')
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
