import { parseChangelog, parseRegistryIndex, type ChangelogEntry, type RegistryIndex } from '#shared/registry'
import { checkSkillFile } from '#shared/skillFormat'
import { SKILL_LIMITS, isScriptFile, unsafeSkillPath } from '#shared/skillPath'
import { compareVersions } from '#shared/semver'
import type { RepoSnapshot } from './github'

/*
 * Turn a repository snapshot (server/utils/github.ts) into skills, and report what's wrong
 * with the repository for /admin.
 *
 * Every skills/<name>/SKILL.md is a skill, whether or not registry/skills.json lists it yet
 * (new skills show up as soon as they are pushed). Each file is checked: valid UTF-8 text for
 * SKILL.md, a valid Agent Skills frontmatter whose `name` matches the folder, safe relative
 * paths and allowed file types for everything else. A skill with errors is left out (and
 * reported); unsafe extra files are dropped from it (and reported).
 */

export interface GitHubSkillFile {
  /** Relative to the skill folder. */
  path: string
  size: number
  script: boolean
}

export interface GitHubSkill {
  slug: string
  title: string
  description: string
  version: string
  author: string | null
  category: string | null
  tags: string[]
  featured: boolean
  license: string | null
  /** Last commit to the folder, from registry/skills.json (null until CI has indexed it). */
  updatedAt: string | null
  /** The SKILL.md body (after the frontmatter). */
  body: string
  /** SKILL.md as it is in the repository. */
  file: string
  files: GitHubSkillFile[]
  changelog: ChangelogEntry[]
}

export interface GitHubRegistryIssue {
  /** Repository-relative path the issue is about. */
  path: string
  level: 'error' | 'warning'
  message: string
}

export interface GitHubRegistry {
  repo: string
  branch: string
  commit: string | null
  fetchedAt: string
  skills: GitHubSkill[]
  issues: GitHubRegistryIssue[]
  /** registry/skills.json, when present and valid. */
  index: RegistryIndex | null
  /** Skills whose folder and index entry disagree (CI hasn't rebuilt the index yet). */
  unindexed: string[]
}

const strictUtf8 = new TextDecoder('utf-8', { fatal: true })
const SKILL_MD = /^skills\/([^/]+)\/SKILL\.md$/

const decode = (bytes: Uint8Array): string | null => {
  try { return strictUtf8.decode(bytes).replace(/^﻿/, '') } catch { return null }
}

const cache = new WeakMap<RepoSnapshot, GitHubRegistry>()

export const readGitHubSkills = (snapshot: RepoSnapshot): GitHubRegistry => {
  const cached = cache.get(snapshot)
  if (cached) return cached

  const issues: GitHubRegistryIssue[] = []
  const skills: GitHubSkill[] = []

  let index: RegistryIndex | null = null
  const indexBytes = snapshot.files.get('registry/skills.json')
  if (indexBytes) {
    index = parseRegistryIndex(decode(indexBytes) ?? '')
    if (!index) issues.push({ path: 'registry/skills.json', level: 'warning', message: 'The index is not valid JSON in the expected format. Run `npm run build` in the skills repository.' })
  } else {
    issues.push({ path: 'registry/skills.json', level: 'warning', message: 'No index yet. The site still finds every skill, but the CLI\'s list and search need it (CI builds it).' })
  }
  const indexed = new Map((index?.skills ?? []).map(s => [s.name, s]))

  // Group files by skill folder.
  const folders = new Map<string, { path: string; bytes: Uint8Array }[]>()
  for (const [path, bytes] of snapshot.files) {
    const m = path.match(/^skills\/([^/]+)\/(.+)$/)
    if (!m) continue
    const list = folders.get(m[1]!) ?? []
    list.push({ path: m[2]!, bytes })
    folders.set(m[1]!, list)
  }

  for (const [folder, entries] of [...folders].sort(([a], [b]) => a.localeCompare(b))) {
    const where = `skills/${folder}`
    const skillEntry = entries.find(e => e.path === 'SKILL.md')
    if (!skillEntry) {
      issues.push({ path: where, level: 'error', message: 'The folder has no SKILL.md.' })
      continue
    }
    const text = decode(skillEntry.bytes)
    if (text === null) {
      issues.push({ path: `${where}/SKILL.md`, level: 'error', message: 'SKILL.md is not valid UTF-8 text.' })
      continue
    }
    const check = checkSkillFile(text, folder)
    for (const message of check.errors) issues.push({ path: `${where}/SKILL.md`, level: 'error', message })
    for (const message of check.warnings) issues.push({ path: `${where}/SKILL.md`, level: 'warning', message })
    if (check.errors.length) continue

    const files: GitHubSkillFile[] = []
    let total = 0
    for (const e of entries.sort((a, b) => a.path.localeCompare(b.path))) {
      const problem = unsafeSkillPath(e.path)
      if (problem) {
        issues.push({ path: `${where}/${e.path}`, level: 'error', message: `Not installable: ${problem}.` })
        continue
      }
      total += e.bytes.byteLength
      files.push({ path: e.path, size: e.bytes.byteLength, script: isScriptFile(e.path) })
    }
    if (files.length > SKILL_LIMITS.maxFiles || total > SKILL_LIMITS.maxSkillBytes) {
      issues.push({ path: where, level: 'error', message: `The skill folder is too big (${files.length} files, ${Math.round(total / 1024)} KB).` })
      continue
    }

    const changelogBytes = entries.find(e => e.path === 'CHANGELOG.md')?.bytes
    const changelog = changelogBytes ? parseChangelog(decode(changelogBytes) ?? '') : []
    const { meta, title } = check.parsed
    const version = meta.version ?? changelog[0]?.version ?? '1.0.0'
    if (changelog[0] && compareVersions(changelog[0].version, version) > 0) {
      issues.push({ path: `${where}/CHANGELOG.md`, level: 'warning', message: `The changelog's newest version (${changelog[0].version}) is newer than metadata.version (${version}).` })
    }

    const entry = indexed.get(folder)
    skills.push({
      slug: folder,
      title: title || folder,
      description: meta.description ?? '',
      version,
      author: meta.author ?? null,
      category: meta.category ?? null,
      tags: (meta.tags ?? []).slice(0, 20),
      featured: !!meta.featured,
      license: meta.license ?? null,
      updatedAt: entry?.updatedAt ?? null,
      body: check.parsed.body,
      file: text.replace(/\r\n?/g, '\n'),
      files,
      changelog,
    })
  }

  // Index and folders out of step: CI rebuilds the index after each push.
  const unindexed = index
    ? skills.filter(s => indexed.get(s.slug)?.version !== s.version).map(s => s.slug)
    : []
  for (const name of indexed.keys()) {
    if (!folders.has(name)) issues.push({ path: 'registry/skills.json', level: 'warning', message: `Lists "${name}", which has no folder any more.` })
  }
  if (unindexed.length) {
    issues.push({ path: 'registry/skills.json', level: 'warning', message: `Not indexed yet (or outdated): ${unindexed.join(', ')}. CI rebuilds it on push to the default branch.` })
  }

  const result: GitHubRegistry = {
    repo: snapshot.repo,
    branch: snapshot.branch,
    commit: snapshot.commit,
    fetchedAt: new Date(snapshot.fetchedAt).toISOString(),
    skills,
    issues,
    index,
    unindexed,
  }
  cache.set(snapshot, result)
  return result
}
