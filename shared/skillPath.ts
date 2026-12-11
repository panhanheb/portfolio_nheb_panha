/*
 * Which files a skill folder may contain, and the limits on them. A skill is a folder:
 *
 *   skills/<name>/SKILL.md            required
 *   skills/<name>/references/*.md     optional docs the agent reads when needed
 *   skills/<name>/scripts/*           optional helper scripts (never run by the registry or CLI)
 *   skills/<name>/assets/*            optional templates, images
 *
 * Used by the server (reading the GitHub repository) and the panha-skills CLI (writing files to
 * disk), so a file the site lists is exactly a file the CLI is willing to install. Every path
 * is checked before use: no absolute paths, no "..", no hidden files, no Windows device names.
 */

/** Lowercase letters, digits and single hyphens, 1-64 characters (Agent Skills `name`). */
export const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const SKILL_NAME_MAX = 64

export const SKILL_LIMITS = {
  /** Files in one skill folder. */
  maxFiles: 200,
  /** One file. */
  maxFileBytes: 2 * 1024 * 1024,
  /** All files of one skill together. */
  maxSkillBytes: 10 * 1024 * 1024,
  /** Folder depth below the skill folder (references/a/b.md is 3). */
  maxDepth: 6,
  /** Length of a path inside the skill folder. */
  maxPathLength: 200,
} as const

/** File types a skill may ship. Anything else (binaries, archives, executables) is refused. */
const ALLOWED_EXTENSIONS = new Set([
  // Docs and data
  'md', 'mdx', 'txt', 'json', 'jsonc', 'yaml', 'yml', 'toml', 'csv', 'tsv', 'xml', 'ini', 'env.example',
  // Code samples and helper scripts (installed as plain files, never executed)
  'html', 'css', 'scss', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'vue', 'svelte', 'dart', 'py', 'rb', 'go', 'rs',
  'java', 'kt', 'kts', 'swift', 'c', 'h', 'cc', 'cpp', 'hpp', 'cs', 'php', 'sql', 'sh', 'bash', 'zsh', 'ps1',
  'graphql', 'gql', 'prisma', 'proto', 'gradle', 'cmake', 'lua', 'r',
  // Images and documents
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'ico', 'pdf',
])

/** Extension-less files that are fine to ship. */
const ALLOWED_NAMES = new Set(['LICENSE', 'NOTICE', 'Makefile', 'Dockerfile', 'CMakeLists.txt'])

/** Extensions an agent (or a person) might run: installed, but flagged for review. */
const SCRIPT_EXTENSIONS = new Set(['sh', 'bash', 'zsh', 'ps1', 'py', 'rb', 'js', 'mjs', 'cjs', 'ts', 'lua'])

const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/

const extensionOf = (name: string) => {
  if (/\.env\.example$/i.test(name)) return 'env.example'
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

/**
 * Why a path inside a skill folder is unsafe, or null when it is fine.
 * `path` uses forward slashes and is relative to the skill folder: "references/setup.md".
 */
export const unsafeSkillPath = (path: string): string | null => {
  if (typeof path !== 'string' || !path) return 'empty path'
  if (path.length > SKILL_LIMITS.maxPathLength) return 'path too long'
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(path)) return 'control characters in path'
  if (path.includes('\\')) return 'backslash in path'
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path)) return 'absolute path'
  const segments = path.split('/')
  if (segments.length > SKILL_LIMITS.maxDepth) return 'folder nesting too deep'
  for (const s of segments) {
    if (!s) return 'empty path segment'
    if (s === '.' || s === '..') return 'relative path segment ("." or "..")'
    if (s.startsWith('.')) return 'hidden file or folder'
    if (!SEGMENT.test(s)) return `unsupported characters in "${s}" (use letters, digits, ".", "_" and "-")`
    if (WINDOWS_DEVICE.test(s)) return `"${s}" is a reserved name on Windows`
    if (/[. ]$/.test(s)) return 'segment ends with a dot'
  }
  const name = segments[segments.length - 1]!
  if (!ALLOWED_NAMES.has(name) && !ALLOWED_EXTENSIONS.has(extensionOf(name))) {
    return `file type not allowed (${extensionOf(name) ? `.${extensionOf(name)}` : 'no extension'})`
  }
  return null
}

export const isSafeSkillPath = (path: string) => unsafeSkillPath(path) === null

/** Allowed types that are binary: a skill folder may ship them, but /admin (which stores text) can't edit them. */
const BINARY_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'pdf'])

/** True for a text file type (Markdown, code, data). Combine with unsafeSkillPath() for the full check. */
export const isTextSkillPath = (path: string) => !BINARY_EXTENSIONS.has(extensionOf(path.split('/').pop() ?? ''))

/** True for files an agent might execute (scripts/ helpers): shown with a "review before running" note. */
export const isScriptFile = (path: string) =>
  path.startsWith('scripts/') || SCRIPT_EXTENSIONS.has(extensionOf(path.split('/').pop() ?? ''))
