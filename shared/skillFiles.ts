import { SKILL_LIMITS, isTextSkillPath, unsafeSkillPath } from './skillPath'

/*
 * Extra files of a skill written in /admin: reference documents (references/*.md), examples and
 * other text files that sit next to SKILL.md in the skill's folder. They are stored with the
 * skill in Supabase (skills.files, supabase_schema.sql section 12), kept in each version's
 * snapshot, served on the skill's page, and committed next to SKILL.md by "Publish to GitHub",
 * so the CLI installs them. The editor and the server run the same checks.
 *
 * Only text lives here. Images and PDFs belong in the GitHub repository; publishing never
 * deletes them.
 */

export interface SkillFile {
  /** Relative to the skill folder, forward slashes: "references/navigation.md". */
  path: string
  /** UTF-8 text, LF line endings. */
  content: string
}

export const SKILL_FILE_LIMITS = {
  /** Extra files per skill (SKILL.md and CHANGELOG.md not counted). */
  maxFiles: 50,
  /** One file. */
  maxFileBytes: 256 * 1024,
  /** All extra files of one skill together. */
  maxTotalBytes: 2 * 1024 * 1024,
} as const

/** Where new documents go: the folder agents are told to read "when the task needs it". */
export const REFERENCES_DIR = 'references'

const encoder = new TextEncoder()
export const textBytes = (text: string) => encoder.encode(text).length

/** SKILL.md comes from the form and CHANGELOG.md from the version notes, so neither can be edited as a file. */
export const reservedSkillFile = (path: string): string | null => {
  const lower = path.toLowerCase()
  if (lower === 'skill.md') return 'SKILL.md is written from the form. Edit it in the Write tab.'
  if (lower === 'changelog.md') return 'CHANGELOG.md is written from each version\'s notes when you publish to GitHub.'
  return null
}

/** Tidy a path typed by a person: trim, forward slashes, no leading "./" or "/", no doubled slashes. */
export const normalizeSkillFilePath = (raw: string) =>
  raw.trim().replace(/\\/g, '/').replace(/\/{2,}/g, '/').replace(/^(?:\.\/|\/)+/, '')

/**
 * Read files from untrusted JSON (a request body or a database row). Malformed entries are kept
 * as empty paths so the checks report them instead of dropping them silently.
 */
export const readSkillFiles = (value: unknown): SkillFile[] => {
  if (!Array.isArray(value)) return []
  return value.slice(0, 500).map((f: any) => ({
    path: typeof f?.path === 'string' ? normalizeSkillFilePath(f.path).slice(0, 400) : '',
    content: typeof f?.content === 'string' ? f.content.replace(/^﻿/, '').replace(/\r\n?/g, '\n') : '',
  }))
}

export interface SkillFileIssue {
  /** The file the issue is about, null for the whole set. */
  path: string | null
  message: string
}

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`

/** Problems that stop the files from being saved or published (empty when they are fine). */
export const checkSkillFiles = (files: SkillFile[]): SkillFileIssue[] => {
  const issues: SkillFileIssue[] = []
  if (files.length > SKILL_FILE_LIMITS.maxFiles) {
    issues.push({ path: null, message: `A skill can have up to ${SKILL_FILE_LIMITS.maxFiles} extra files (this one has ${files.length}).` })
  }

  const seen = new Map<string, string>()
  const paths = new Set(files.map(f => f.path.toLowerCase()))
  let total = 0
  for (const f of files) {
    const label = f.path || '(no name)'
    const reserved = reservedSkillFile(f.path)
    const unsafe = reserved ? null : unsafeSkillPath(f.path)
    if (reserved) issues.push({ path: f.path, message: reserved })
    else if (unsafe) issues.push({ path: f.path, message: `${label}: ${unsafe}.` })
    else if (!isTextSkillPath(f.path)) {
      issues.push({ path: f.path, message: `${label}: images and PDFs can't be stored here. Add them to the GitHub repository.` })
    }

    // Case-insensitive file systems (Windows, macOS) would turn two of these into one file.
    const key = f.path.toLowerCase()
    if (f.path && seen.has(key)) issues.push({ path: f.path, message: `${label}: another file has the same name (${seen.get(key)}).` })
    else seen.set(key, f.path)
    // "references" as a file and "references/a.md" can't both exist.
    if (f.path && [...paths].some(p => p.startsWith(`${key}/`))) issues.push({ path: f.path, message: `${label} is also the name of a folder.` })

    const bytes = textBytes(f.content)
    total += bytes
    if (bytes > SKILL_FILE_LIMITS.maxFileBytes) {
      issues.push({ path: f.path, message: `${label} is ${kb(bytes)}; the limit is ${kb(SKILL_FILE_LIMITS.maxFileBytes)} a file.` })
    }
    if (f.content.includes('\u0000')) issues.push({ path: f.path, message: `${label} contains binary data. Only text files can be stored here.` })
  }
  if (total > SKILL_FILE_LIMITS.maxTotalBytes) {
    issues.push({ path: null, message: `The files add up to ${kb(total)}; the limit is ${kb(SKILL_FILE_LIMITS.maxTotalBytes)} a skill.` })
  }
  if (files.length + 2 > SKILL_LIMITS.maxFiles) {
    issues.push({ path: null, message: `A skill folder can hold up to ${SKILL_LIMITS.maxFiles} files.` })
  }
  return issues
}

/**
 * Files SKILL.md never mentions. Agents load a skill's extra files only when SKILL.md points
 * them there ("read references/navigation.md when ..."), so an unmentioned file is never read.
 */
export const unmentionedSkillFiles = (body: string, files: SkillFile[]) =>
  files.filter(f => f.path && !body.includes(f.path)).map(f => f.path)

/**
 * Add "- `path`" to the body's "## References" section, creating the section at the end when
 * there is none. Returns the body unchanged when it already mentions the path.
 */
export const mentionSkillFile = (body: string, path: string, note = '') => {
  if (!path || body.includes(path)) return body
  const bullet = `- \`${path}\`${note ? ` - ${note}` : ''}`
  const lines = body.replace(/\s+$/, '').split('\n')
  const start = lines.findIndex(l => /^##\s+references?\b/i.test(l.trim()))
  if (start < 0) return `${lines.join('\n')}\n\n## References\n\n${bullet}\n`
  let end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l))
  if (end < 0) end = lines.length
  // After the section's last non-blank line.
  let at = end
  while (at > start + 1 && !lines[at - 1]!.trim()) at--
  lines.splice(at, 0, ...(at === start + 1 ? ['', bullet] : [bullet]))
  return `${lines.join('\n')}\n`
}

/** A free path like "references/new-file.md", "references/new-file-2.md", ... */
export const freeSkillFilePath = (files: SkillFile[], base = `${REFERENCES_DIR}/new-file.md`) => {
  const taken = new Set(files.map(f => f.path.toLowerCase()))
  if (!taken.has(base.toLowerCase())) return base
  const dot = base.lastIndexOf('.')
  const [stem, ext] = dot > base.lastIndexOf('/') ? [base.slice(0, dot), base.slice(dot)] : [base, '']
  for (let n = 2; ; n++) {
    const candidate = `${stem}-${n}${ext}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}

/** Where an uploaded file goes: its name under references/, made safe ("My Notes.md" -> "references/my-notes.md"). */
export const uploadPath = (fileName: string) => {
  const name = fileName.split(/[\\/]/).pop() ?? ''
  const dot = name.lastIndexOf('.')
  const stem = (dot > 0 ? name.slice(0, dot) : name).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'file'
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^a-z0-9.]/g, '') : '.md'
  return `${REFERENCES_DIR}/${stem}${ext}`
}
