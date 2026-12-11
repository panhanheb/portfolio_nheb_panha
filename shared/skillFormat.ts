import { proseLines, stripInline } from './markdown'

/*
 * The SKILL.md format: read and write the frontmatter, check a skill before it is saved or
 * published, and count words and sections. Used by the admin editor (live, as you type) and
 * by the server (again on save, which is what counts).
 *
 * Files are written in the Agent Skills layout that Claude Code and other agents read:
 * `name` and `description` at the top level, everything else in the `metadata` map:
 *
 *   ---
 *   name: nuxt-development
 *   description: Build modern applications using Nuxt 4. Use when ...
 *   metadata:
 *     version: "1.0.0"
 *     author: Nheb Panha
 *     category: Web Development
 *     tags: Nuxt, Vue, TypeScript
 *   ---
 *
 * Reading also accepts registry.md's flat layout (version, author, category and a `tags:` list
 * at the top level).
 */

/** Lowercase letters, digits and single hyphens, e.g. "nuxt-development". */
export const SKILL_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const SKILL_SLUG_MAX = 64
export const SKILL_DESCRIPTION_MAX = 1024
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

/** Paths the skills site and its API use, so they can't be skill slugs. */
export const RESERVED_SKILL_SLUGS = new Set([
  'categories', 'tags', 'search', 'manage', 'import', 'api', 'admin', 'image', 'images', 'assets',
  'fonts', 'favicon', 'sitemap', 'robots', 'feed', 'rss', 'new', 'edit', 'download',
  // Pages of the skills site (pages/skills/**) and the registry API.
  'dashboard', 'docs', 'about', 'login', 'auth', 'favorites', 'installed', 'registry', 'stats', 'skills',
])

/** The sections registry.md recommends, in order. */
export const TEMPLATE_SECTIONS = ['Purpose', 'Technologies', 'Instructions', 'Best Practices', 'Examples']

/** Starting body for a new skill (registry.md, "Recommended SKILL.md Format"). */
export const skillTemplate = (title = 'New skill') => `# ${title}

## Purpose

What this skill helps the agent do, in one or two sentences.

## Technologies

- Nuxt 4
- Vue 3
- TypeScript

## Instructions

1. Analyze the project requirements.
2. Design the architecture.
3. Build reusable components.
4. Test and optimize.

## Best Practices

- Use TypeScript.
- Validate input and handle errors.

## Examples

Add a short, practical example.
`

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SKILL_SLUG_MAX)
    .replace(/-+$/, '')

/** "1.4.2" -> "1.4.3" / "1.5.0" / "2.0.0". */
export const bumpVersion = (version: string, part: 'patch' | 'minor' | 'major') => {
  const [major = 0, minor = 0, patch = 0] = (version.match(/^(\d+)\.(\d+)\.(\d+)/)?.slice(1) ?? []).map(Number)
  if (part === 'major') return `${major + 1}.0.0`
  if (part === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

/** Tags from "Nuxt, Vue" or a list: trimmed, no empty ones, no duplicates (case-insensitive). */
export const cleanTags = (tags: string | string[]): string[] => {
  const list = Array.isArray(tags) ? tags : tags.split(',')
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of list) {
    const tag = String(raw).replace(/\s+/g, ' ').trim()
    const key = slugify(tag)
    if (!tag || !key || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
  }
  return out
}

/* ------------------------------- Frontmatter -------------------------------- */

type YamlValue = string | string[] | YamlMap
interface YamlMap { [key: string]: YamlValue }
interface Line { raw: string; indent: number; text: string }

const unquote = (value: string): string => {
  const v = value.trim()
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) {
    try { return JSON.parse(v) } catch { return v.slice(1, -1) }
  }
  if (v.length >= 2 && v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'")
  return v
}

const parseScalar = (raw: string): string | string[] => {
  let v = raw.trim()
  // Drop a trailing "# comment": after the closing quote, or anywhere after a space.
  const quoted = v.match(/^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s*(?:#.*)?$/)
  v = quoted ? quoted[1]! : v.replace(/\s+#.*$/, '')
  if (v.startsWith('[') && v.endsWith(']')) {
    return v.slice(1, -1).split(',').map(unquote).filter(Boolean) // [a, "b", c]
  }
  return unquote(v)
}

const isSkippable = (l: Line) => !l.text || l.text.startsWith('#')

/** Lines the reader could not make sense of, collected while parsing (shown by the validators). */
type Problems = string[]

const parseList = (lines: Line[], i: number, indent: number, problems: Problems = []): [string[], number] => {
  const list: string[] = []
  while (i < lines.length) {
    const l = lines[i]!
    if (isSkippable(l)) { i++; continue }
    if (l.indent > indent) { problems.push(`Unexpected indentation: "${l.text.slice(0, 40)}"`); i++; continue }
    if (l.indent !== indent || !/^-(\s|$)/.test(l.text)) break
    const v = parseScalar(l.text.slice(1))
    list.push(Array.isArray(v) ? v.join(', ') : v)
    i++
  }
  return [list, i]
}

const parseMap = (lines: Line[], i: number, indent: number, problems: Problems = []): [YamlMap, number] => {
  const map: YamlMap = {}
  while (i < lines.length) {
    const l = lines[i]!
    if (isSkippable(l)) { i++; continue }
    if (l.indent < indent) break
    const m = l.indent === indent ? l.text.match(/^("[^"]*"|'[^']*'|[^:]+?)\s*:(?:\s+(.*))?$/) : null
    i++
    if (!m) {
      problems.push(l.indent > indent
        ? `Unexpected indentation: "${l.text.slice(0, 40)}"`
        : `Not a "key: value" line: "${l.text.slice(0, 40)}"`)
      continue
    }
    const key = unquote(m[1]!)
    if (Object.prototype.hasOwnProperty.call(map, key)) problems.push(`"${key}" appears twice.`)
    const rest = (m[2] ?? '').trim()

    if (/^[|>][+-]?$/.test(rest)) {
      // Block scalar: "|" keeps line breaks, ">" folds them into spaces.
      const parts: string[] = []
      let blockIndent = -1
      while (i < lines.length && (!lines[i]!.text || lines[i]!.indent > indent)) {
        const line = lines[i]!
        if (line.text && blockIndent < 0) blockIndent = line.indent
        parts.push(line.text ? line.raw.slice(blockIndent) : '')
        i++
      }
      while (parts.length && !parts[parts.length - 1]) parts.pop()
      map[key] = rest.startsWith('|')
        ? parts.join('\n')
        : parts.join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1 ').replace(/\n\n/g, '\n')
      continue
    }
    if (rest && !rest.startsWith('#')) {
      map[key] = parseScalar(rest)
      continue
    }
    // "key:" alone: a nested map or list below it (a list may sit at the same indent).
    let j = i
    while (j < lines.length && isSkippable(lines[j]!)) j++
    const next = lines[j]
    if (next && (next.indent > indent || (next.indent === indent && /^-(\s|$)/.test(next.text)))) {
      const [value, after] = /^-(\s|$)/.test(next.text) ? parseList(lines, j, next.indent, problems) : parseMap(lines, j, next.indent, problems)
      map[key] = value
      i = after
    } else {
      map[key] = ''
    }
  }
  return [map, i]
}

const FRONTMATTER = /^﻿?---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/

export interface SkillFileMeta {
  name?: string
  description?: string
  version?: string
  author?: string
  category?: string
  tags?: string[]
  featured?: boolean
  /** Agent Skills optional fields. */
  license?: string
  compatibility?: string
}

export interface ParsedSkillFile {
  meta: SkillFileMeta
  /** Text of the first "# " heading, if any. */
  title?: string
  /** Everything after the frontmatter (the "# " heading included). */
  body: string
  hasFrontmatter: boolean
  /** Frontmatter lines that aren't valid YAML for a skill (tabs, stray lines, duplicate keys). */
  yamlProblems: string[]
}

/** Read a SKILL.md file (or plain Markdown without frontmatter). */
export const parseSkillFile = (text: string): ParsedSkillFile => {
  const src = text.replace(/\r\n?/g, '\n')
  const m = src.match(FRONTMATTER)
  let data: YamlMap = {}
  const yamlProblems: string[] = []
  if (m) {
    const rawLines = m[1]!.split('\n')
    if (rawLines.some(raw => /^ *\t/.test(raw))) yamlProblems.push('Tabs are not allowed for indentation in YAML. Use spaces.')
    const lines = rawLines.map(raw => ({ raw, indent: raw.match(/^ */)![0].length, text: raw.trim() }))
    data = parseMap(lines, 0, 0, yamlProblems)[0]
  }
  const body = (m ? src.slice(m[0].length) : src).replace(/^\n+/, '')
  const nested = typeof data.metadata === 'object' && !Array.isArray(data.metadata) ? data.metadata : {}
  const pick = (key: string): YamlValue | undefined => data[key] ?? nested[key]
  const str = (v: YamlValue | undefined) => (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.join(', ') : undefined) || undefined
  const tags = pick('tags')

  const meta: SkillFileMeta = {
    name: str(data.name),
    description: str(data.description),
    version: str(pick('version')),
    author: str(pick('author')),
    category: str(pick('category')),
    tags: tags === undefined || typeof tags === 'object' && !Array.isArray(tags) ? undefined : cleanTags(tags),
    featured: str(pick('featured'))?.toLowerCase() === 'true' || undefined,
    license: str(data.license),
    compatibility: str(data.compatibility),
  }
  return { meta, title: splitTitle(body).title, body, hasFrontmatter: !!m, yamlProblems }
}

/** A YAML scalar: plain when that is safe, otherwise double-quoted (JSON strings are valid YAML). */
const yamlString = (value: string) => {
  const plain =
    value !== '' &&
    !/^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(value) &&
    !/\s$/.test(value) &&
    !/: |\s#|\n/.test(value) &&
    !/:$/.test(value) &&
    !/^(true|false|yes|no|on|off|null|~)$/i.test(value) &&
    !/^[\d.+\-eE_]+$/.test(value) // would read as a number
  return plain ? value : JSON.stringify(value)
}

export interface SkillFileFields {
  slug: string
  title: string
  description: string
  version: string
  author?: string
  category?: string
  tags?: string[]
  featured?: boolean
  /** Agent Skills top-level fields, kept when a GitHub skill is published again from /admin. */
  license?: string
  compatibility?: string
  body: string
}

/** Write the SKILL.md file for a skill: frontmatter from the fields, then the body under a "# title". */
export const buildSkillFile = (f: SkillFileFields): string => {
  const oneLine = (v?: string) => v?.replace(/\s*\n\s*/g, ' ').trim()
  const license = oneLine(f.license)
  const compatibility = oneLine(f.compatibility)?.slice(0, SKILL_COMPATIBILITY_MAX)
  const metadata: [string, string][] = [['version', f.version]]
  if (f.author) metadata.push(['author', f.author])
  if (f.category) metadata.push(['category', f.category])
  if (f.tags?.length) metadata.push(['tags', f.tags.join(', ')])
  if (f.featured) metadata.push(['featured', 'true'])

  const body = f.body.replace(/\r\n?/g, '\n').trim()
  const withTitle = splitTitle(body).title !== undefined ? body : `# ${f.title}\n\n${body}`
  return [
    '---',
    `name: ${f.slug}`,
    `description: ${yamlString(f.description.replace(/\s*\n\s*/g, ' ').trim())}`,
    ...(license ? [`license: ${yamlString(license)}`] : []),
    ...(compatibility ? [`compatibility: ${yamlString(compatibility)}`] : []),
    'metadata:',
    ...metadata.map(([k, v]) => `  ${k}: ${k === 'featured' ? v : yamlString(v)}`),
    '---',
    '',
    withTitle,
    '',
  ].join('\n')
}

/** The first "# " heading outside code blocks, and the body without it. */
export const splitTitle = (body: string): { title?: string; rest: string } => {
  const lines = body.split('\n')
  const h1 = proseLines(body).find(({ line }) => /^#\s+\S/.test(line))
  if (!h1) return { rest: body }
  const title = stripInline(h1.line.replace(/^#\s+/, '').replace(/\s+#+\s*$/, ''))
  lines.splice(h1.index, 1)
  return { title, rest: lines.join('\n').replace(/^\n+/, '') }
}

/* ---------------------------------- Stats ----------------------------------- */

export const skillStats = (body: string) => {
  const prose = proseLines(body).map(l => l.line)
  const words = prose.join(' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length
  const sections = prose.filter(l => /^##\s+\S/.test(l)).length
  return { words, sections, minutes: Math.max(1, Math.round(words / 220)) }
}

/* -------------------------------- Validation -------------------------------- */

/** 'files': the skill's extra files (shared/skillFiles.ts). */
export type SkillField = 'title' | 'slug' | 'description' | 'version' | 'category' | 'tags' | 'content' | 'files'
export interface SkillIssue { field: SkillField; message: string }

export interface SkillCheckInput {
  title: string
  slug: string
  description: string
  version: string
  /** Category name, '' when none. */
  category: string
  tags: string[]
  content: string
}

export interface SkillCheck {
  /** Block saving at all. */
  errors: SkillIssue[]
  /** Block publishing (and saving a skill that is already published). */
  publishErrors: SkillIssue[]
  /** Worth fixing, never blocking. */
  warnings: SkillIssue[]
  /** registry.md's recommended sections, and whether the body has each. */
  sections: { name: string; present: boolean }[]
}

export const validateSkill = (s: SkillCheckInput): SkillCheck => {
  const errors: SkillIssue[] = []
  const publishErrors: SkillIssue[] = []
  const warnings: SkillIssue[] = []

  const title = s.title.trim()
  if (!title) errors.push({ field: 'title', message: 'Add a title.' })
  else if (title.length > 120) errors.push({ field: 'title', message: 'Keep the title under 120 characters.' })

  const slug = s.slug.trim()
  if (!slug) errors.push({ field: 'slug', message: 'Add a slug (the address and the SKILL.md name).' })
  else if (!SKILL_SLUG_PATTERN.test(slug)) errors.push({ field: 'slug', message: 'Use lowercase letters, numbers and single hyphens only, e.g. nuxt-development.' })
  else if (slug.length > SKILL_SLUG_MAX) errors.push({ field: 'slug', message: `Keep the slug under ${SKILL_SLUG_MAX} characters.` })
  else if (RESERVED_SKILL_SLUGS.has(slug)) errors.push({ field: 'slug', message: `"${slug}" is used by the site itself. Pick another slug.` })

  const description = s.description.trim()
  if (!description) errors.push({ field: 'description', message: 'Add a description: what the skill does and when to use it.' })
  else if (description.length > SKILL_DESCRIPTION_MAX) errors.push({ field: 'description', message: `Keep the description under ${SKILL_DESCRIPTION_MAX} characters (agents cut longer ones).` })
  else if (description.length < 50) warnings.push({ field: 'description', message: 'The description is short. Agents choose a skill by this text, so say what it does and when to use it.' })

  if (!SEMVER.test(s.version.trim())) errors.push({ field: 'version', message: 'Use a version like 1.0.0.' })

  if (s.tags.length > 20) errors.push({ field: 'tags', message: 'Use 20 tags or fewer.' })
  const longTag = s.tags.find(t => t.length > 40)
  if (longTag) errors.push({ field: 'tags', message: `"${longTag.slice(0, 20)}…" is too long for a tag (40 characters at most).` })

  if (!s.category.trim()) publishErrors.push({ field: 'category', message: 'Pick a category.' })

  const body = s.content.replace(/\r\n?/g, '\n')
  if (FRONTMATTER.test(body.trimStart())) {
    errors.push({ field: 'content', message: 'Remove the --- frontmatter from the body: it is built from the fields. Use "Import SKILL.md" to read one in.' })
  }
  const prose = proseLines(body)
  const { title: h1 } = splitTitle(body)
  const hasText = prose.some(({ line }) => line.trim() && !/^#{1,6}\s/.test(line.trim()))
  const sections = prose.filter(({ line }) => /^##\s+\S/.test(line)).map(({ line }) => stripInline(line.replace(/^##\s+/, '')))

  if (!body.trim()) publishErrors.push({ field: 'content', message: 'Write the instructions.' })
  else {
    if (!hasText) publishErrors.push({ field: 'content', message: 'The body has headings but no text yet.' })
    if (!sections.length) publishErrors.push({ field: 'content', message: 'Split the instructions into sections with "## " headings.' })
  }
  const fences = body.split('\n').filter(l => /^\s*```/.test(l)).length
  if (fences % 2) publishErrors.push({ field: 'content', message: 'A ``` code block is never closed.' })

  if (h1 && title && h1.toLowerCase() !== title.toLowerCase()) {
    warnings.push({ field: 'content', message: `The first heading ("${h1}") differs from the title. The page shows the title.` })
  }
  const relative = prose.flatMap(({ line }) => [...line.matchAll(/(?<!!)\[[^\]]+\]\(([^)\s]+)\)/g)].map(m => m[1]!))
    .filter(url => !/^(https?:|mailto:|#)/i.test(url))
  if (relative.length) warnings.push({ field: 'content', message: `Links to ${relative.slice(0, 2).join(', ')}${relative.length > 2 ? ' and more' : ''} show as plain text on the site. Use full https:// links.` })
  const insecure = prose.flatMap(({ line }) => [...line.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(m => m[1]!))
    .filter(url => !/^https:\/\//i.test(url))
  if (insecure.length) warnings.push({ field: 'content', message: 'Images need an https:// link to show on the site.' })

  const have = new Set(sections.map(n => n.toLowerCase()))
  return {
    errors,
    publishErrors,
    warnings,
    sections: TEMPLATE_SECTIONS.map(name => ({ name, present: have.has(name.toLowerCase()) })),
  }
}

/* ------------------------- Whole-file check (GitHub, CLI) ------------------------- */

export interface SkillFileCheck {
  /** The parsed file (meta, title, body). */
  parsed: ParsedSkillFile
  /** The skill can't be listed or installed. */
  errors: string[]
  /** Worth fixing, never blocking. */
  warnings: string[]
}

/** Agent Skills spec limits (agentskills.io/specification). */
export const SKILL_COMPATIBILITY_MAX = 500
/** SKILL.md is read whole by the agent: past this many lines, move detail into references/. */
export const SKILL_RECOMMENDED_LINES = 500
/** Refuse SKILL.md files bigger than this. */
export const SKILL_FILE_MAX_BYTES = 512 * 1024

/**
 * Check a complete SKILL.md (frontmatter and body) against the Agent Skills format:
 * `name` matches the folder, `description` says what the skill does, `metadata.version` is a
 * semantic version, the YAML parses, the body has instructions. Used on every file read from
 * the GitHub repository and by the CLI before it writes anything to disk.
 */
export const checkSkillFile = (text: string, folderName?: string): SkillFileCheck => {
  const errors: string[] = []
  const warnings: string[] = []
  const bytes = new TextEncoder().encode(text).length
  const parsed = parseSkillFile(text)
  const { meta } = parsed

  if (bytes > SKILL_FILE_MAX_BYTES) errors.push(`SKILL.md is ${Math.round(bytes / 1024)} KB; the limit is ${SKILL_FILE_MAX_BYTES / 1024} KB.`)
  if (!parsed.hasFrontmatter) {
    errors.push('SKILL.md must start with YAML frontmatter between "---" lines (name and description).')
    return { parsed, errors, warnings }
  }
  for (const p of parsed.yamlProblems.slice(0, 5)) errors.push(`Frontmatter: ${p}`)

  const name = meta.name ?? ''
  if (!name) errors.push('Frontmatter needs a `name`.')
  else if (name.length > SKILL_SLUG_MAX) errors.push(`\`name\` is longer than ${SKILL_SLUG_MAX} characters.`)
  else if (!SKILL_SLUG_PATTERN.test(name)) errors.push('`name` may only use lowercase letters, digits and single hyphens (no leading or trailing hyphen).')
  else if (RESERVED_SKILL_SLUGS.has(name)) errors.push(`\`name\` "${name}" is reserved by the skills site.`)
  if (name && folderName !== undefined && name !== folderName) errors.push(`\`name\` ("${name}") must match its folder name ("${folderName}").`)

  const description = meta.description ?? ''
  if (!description) errors.push('Frontmatter needs a `description`: what the skill does and when to use it.')
  else if (description.length > SKILL_DESCRIPTION_MAX) errors.push(`\`description\` is longer than ${SKILL_DESCRIPTION_MAX} characters.`)
  else if (description.length < 50) warnings.push('The description is short. Agents pick skills by it, so say what it does and when to use it.')

  if (meta.compatibility && meta.compatibility.length > SKILL_COMPATIBILITY_MAX) errors.push(`\`compatibility\` is longer than ${SKILL_COMPATIBILITY_MAX} characters.`)
  if (meta.version === undefined) warnings.push('No `metadata.version`; the registry shows it as 1.0.0.')
  else if (!SEMVER.test(meta.version)) errors.push(`\`metadata.version\` "${meta.version}" is not a version like 1.0.0.`)
  if (meta.tags && meta.tags.length > 20) warnings.push('More than 20 tags; only the first 20 are used.')

  const body = parsed.body
  if (!body.trim()) errors.push('SKILL.md has no instructions below the frontmatter.')
  else {
    const lines = body.split('\n').length
    if (lines > SKILL_RECOMMENDED_LINES) warnings.push(`SKILL.md body is ${lines} lines; keep it under ${SKILL_RECOMMENDED_LINES} and move detail into references/.`)
    const fences = body.split('\n').filter(l => /^\s*```/.test(l)).length
    if (fences % 2) warnings.push('A ``` code block is never closed.')
    if (!proseLines(body).some(({ line }) => /^##\s+\S/.test(line))) warnings.push('Split the instructions into sections with "## " headings.')
  }
  return { parsed, errors, warnings }
}
