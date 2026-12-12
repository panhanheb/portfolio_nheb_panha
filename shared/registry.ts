/*
 * The public skills repository on GitHub (the source of truth for installable skills), the
 * shape of its index file, and the install commands shown on the site. Shared by the server,
 * the pages and the panha-skills CLI (packages/cli), so all of them agree.
 *
 * Repository layout (see packages/nhebpanha-skills):
 *
 *   skills/<name>/SKILL.md        one folder per skill, <name> = the SKILL.md `name`
 *   skills/<name>/CHANGELOG.md    optional, "## [1.1.0] - 2026-11-02" sections
 *   skills/<name>/references/...  optional extra files
 *   registry/skills.json          index, rebuilt by CI (scripts/build-registry.mjs)
 */

/** owner/name of the public skills repository (override with NUXT_PUBLIC_SKILLS_REPO / --repo). */
export const DEFAULT_SKILLS_REPO = 'panhanheb/myskill'
export const DEFAULT_SKILLS_BRANCH = 'main'

/** The skills site, used by the CLI for links and anonymous install counts. */
export const SKILLS_SITE_ORIGIN = 'https://skill.nhebpanha.cyou'

/** npm package name of the CLI. */
export const CLI_PACKAGE = 'panha-skills'

/** "owner/name": GitHub user/org (1-39 chars) and repository name. */
export const REPO_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}\/[A-Za-z0-9._-]{1,100}$/
/** A branch or tag: no "..", no leading "/" or "-", conservative characters only. */
export const REF_PATTERN = /^(?![-/])(?!.*\.\.)(?!.*\/\/)[A-Za-z0-9._/-]{1,200}(?<![./])$/

export const isValidRepo = (repo: string) => REPO_PATTERN.test(repo) && !repo.endsWith('.git')
export const isValidRef = (ref: string) => REF_PATTERN.test(ref)

/* --------------------------- registry/skills.json ---------------------------- */

export interface RegistryIndexFile {
  /** Relative to the skill folder: "SKILL.md", "references/setup.md". */
  path: string
  size: number
  /** Hex SHA-256 of the file. */
  sha256: string
}

export interface RegistryIndexSkill {
  /** The SKILL.md `name`, also the folder name and the URL slug. */
  name: string
  /** "skills/<name>" */
  path: string
  /** Text of the first "# " heading (falls back to `name`). */
  title: string
  description: string
  version: string
  author?: string
  category?: string
  tags: string[]
  license?: string
  featured?: boolean
  /** Date of the last commit that touched the folder (ISO), when CI could tell. */
  updatedAt?: string | null
  files: RegistryIndexFile[]
}

export interface RegistryIndex {
  schemaVersion: 1
  /** "owner/name" the index was built for. */
  repository: string
  generatedAt: string
  skills: RegistryIndexSkill[]
}

/** Parse and sanity-check registry/skills.json. Unknown or broken entries are dropped. */
export const parseRegistryIndex = (text: string): RegistryIndex | null => {
  let raw: any
  try { raw = JSON.parse(text) } catch { return null }
  if (!raw || typeof raw !== 'object' || raw.schemaVersion !== 1 || !Array.isArray(raw.skills)) return null
  const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : undefined)
  const skills: RegistryIndexSkill[] = []
  for (const s of raw.skills.slice(0, 5000)) {
    const name = str(s?.name, 64)
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) continue
    skills.push({
      name,
      path: `skills/${name}`,
      title: str(s.title, 200) || name,
      description: str(s.description, 1024) ?? '',
      version: str(s.version, 50) || '1.0.0',
      author: str(s.author, 200),
      category: str(s.category, 100),
      tags: Array.isArray(s.tags) ? s.tags.filter((t: unknown) => typeof t === 'string').slice(0, 20).map((t: string) => t.slice(0, 40)) : [],
      license: str(s.license, 100),
      featured: s.featured === true,
      updatedAt: str(s.updatedAt, 40) ?? null,
      files: Array.isArray(s.files)
        ? s.files
            .filter((f: any) => f && typeof f.path === 'string' && typeof f.sha256 === 'string' && Number.isFinite(f.size))
            .slice(0, 500)
            .map((f: any) => ({ path: f.path, size: Number(f.size), sha256: String(f.sha256).toLowerCase() }))
        : [],
    })
  }
  return {
    schemaVersion: 1,
    repository: str(raw.repository, 200) ?? '',
    generatedAt: str(raw.generatedAt, 40) ?? '',
    skills,
  }
}

/* --------------------------------- URLs ---------------------------------- */

export const repoUrl = (repo: string) => `https://github.com/${repo}`
export const skillTreeUrl = (repo: string, branch: string, slug: string) => `https://github.com/${repo}/tree/${branch}/skills/${slug}`
export const skillFileUrl = (repo: string, branch: string, slug: string, path: string) =>
  `https://github.com/${repo}/blob/${branch}/skills/${slug}/${path.split('/').map(encodeURIComponent).join('/')}`
export const rawFileUrl = (repo: string, ref: string, path: string) =>
  `https://raw.githubusercontent.com/${repo}/${ref}/${path.split('/').map(encodeURIComponent).join('/')}`
/** Whole repository as .tar.gz (no API rate limit; the commit id is in the archive). */
export const archiveUrl = (repo: string, ref: string) => `https://codeload.github.com/${repo}/tar.gz/${ref}`

/* ---------------------------- Install commands ---------------------------- */

export interface InstallCommands {
  /** This registry's CLI: `npx panha-skills add <slug>`. Null when the skill isn't in the GitHub repository. */
  panha: string | null
  /** The open `skills` CLI (skills.sh): `npx skills add owner/repo --skill <slug> -a claude-code`. */
  skills: string | null
  /** No CLI: download SKILL.md with curl into Claude Code's project folder. */
  curl: string
}

/** The agent install commands name when the reader hasn't picked one. */
export const DEFAULT_INSTALL_AGENT = 'claude-code'

/**
 * The `skills` command always names the agent: without -a, `npx skills add` reuses the agents
 * picked last time (any project), so a skill can land only in .agents/skills, which Claude
 * Code never reads. Agent ids are the same in both CLIs (shared/agents.ts).
 */
export const skillsCliCommand = (repo: string, slug: string, opts: { agent?: string; global?: boolean } = {}) =>
  `npx skills add ${repo} --skill ${slug} -a ${opts.agent || DEFAULT_INSTALL_AGENT}${opts.global ? ' -g' : ''}`

/**
 * This registry's CLI with the choices spelled out, as the home page's live preview shows it:
 * `npx panha-skills add nuxt-development -a claude-code,cursor -g --live`. Without agents the
 * CLI uses the ones it finds on the computer.
 */
export const panhaAddCommand = (slug: string, opts: { agents?: readonly string[]; global?: boolean; live?: boolean } = {}) =>
  `npx ${CLI_PACKAGE} add ${slug}${opts.agents?.length ? ` -a ${opts.agents.join(',')}` : ''}${opts.global ? ' -g' : ''}${opts.live ? ' --live' : ''}`

export const installCommands = (opts: { slug: string; repo: string; installable: boolean; downloadUrl: string }): InstallCommands => ({
  panha: opts.installable ? `npx ${CLI_PACKAGE} add ${opts.slug}` : null,
  skills: opts.installable ? skillsCliCommand(opts.repo, opts.slug) : null,
  curl: `curl --create-dirs -fsSL ${opts.downloadUrl} -o .claude/skills/${opts.slug}/SKILL.md`,
})

/* ------------------------------- Changelog -------------------------------- */

export interface ChangelogEntry {
  version: string
  /** YYYY-MM-DD when the heading has one. */
  date: string | null
  /** The section's Markdown (rendered by the caller). */
  body: string
}

const CHANGELOG_HEADING = /^##\s+\[?v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]?(?:\s*(?:[-–—(]|\s)\s*(\d{4}-\d{2}-\d{2})\)?)?\s*$/

/**
 * CHANGELOG.md in the "Keep a Changelog" style: "## [1.1.0] - 2026-11-02" (or "## 1.1.0",
 * "## v1.1.0 (2026-11-02)") followed by that version's notes. Newest first, as written.
 */
export const parseChangelog = (text: string): ChangelogEntry[] => {
  const entries: ChangelogEntry[] = []
  let current: ChangelogEntry | null = null
  let inFence = false
  const lines: string[] = []
  const flush = () => {
    if (current) entries.push({ ...current, body: lines.join('\n').trim() })
    lines.length = 0
  }
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*```/.test(line)) inFence = !inFence
    const m = !inFence && line.match(CHANGELOG_HEADING)
    if (m) {
      flush()
      current = { version: m[1]!, date: m[2] ?? null, body: '' }
      continue
    }
    if (!inFence && /^##\s/.test(line)) { flush(); current = null; continue } // "## [Unreleased]" and others
    if (current) lines.push(line)
  }
  flush()
  return entries.slice(0, 100)
}

/**
 * Add a "## [version] - date" section with `notes` at the top of a CHANGELOG.md (creating the
 * file when there is none). A version that is already there is left as it is.
 */
export const addChangelogEntry = (existing: string | null, version: string, date: string, notes: string): string => {
  const text = (existing ?? '').replace(/\r\n?/g, '\n')
  if (parseChangelog(text).some(e => e.version === version)) return text.endsWith('\n') || !text ? text : `${text}\n`
  const body = notes.trim()
    ? notes.trim().split('\n').map(l => (/^\s*([-*]|\d+\.)\s/.test(l) || !l.trim() ? l : `- ${l.trim()}`)).join('\n')
    : '- Updated.'
  const section = `## [${version}] - ${date}\n\n${body}\n`
  if (!text.trim()) return `# Changelog\n\n${section}`
  const lines = text.split('\n')
  // After the "# Changelog" title (and any intro), before the first "## " section.
  const first = lines.findIndex(l => /^##\s/.test(l))
  if (first === -1) return `${text.trimEnd()}\n\n${section}`
  return [...lines.slice(0, first), section, ...lines.slice(first)].join('\n').replace(/\n{3,}/g, '\n\n')
}
