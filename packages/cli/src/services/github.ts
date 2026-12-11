import { gunzipSync } from 'node:zlib'
import {
  DEFAULT_SKILLS_BRANCH,
  DEFAULT_SKILLS_REPO,
  archiveUrl,
  isValidRef,
  isValidRepo,
  parseRegistryIndex,
  rawFileUrl,
  type RegistryIndex,
} from '#shared/registry'
import { SKILL_LIMITS, SKILL_NAME_PATTERN, unsafeSkillPath } from '#shared/skillPath'
import { TarError, readTar, stripArchiveRoot } from '#shared/tar'
import { CliError } from '../ui'
import { VERSION } from '../version'

/*
 * Talks to GitHub without the REST API (so no rate limit and no token needed):
 *   - the index:  raw.githubusercontent.com/<repo>/<ref>/registry/skills.json
 *   - the files:  codeload.github.com/<repo>/tar.gz/<ref>, one archive for every skill
 *                 requested, read in memory; nothing is written to disk here.
 * Every path in the archive is checked (shared/skillPath.ts) before a file is kept, so ".."
 * segments, absolute paths, links and unknown file types never reach the installer.
 */

export interface RegistrySource {
  /** "owner/name" */
  repo: string
  /** Branch, tag or commit. */
  ref: string
  /** The official registry (install counts are only sent for it). */
  official: boolean
}

export interface SkillFile {
  /** Relative to the skill folder: "SKILL.md", "references/setup.md". */
  path: string
  data: Uint8Array
}

export interface DownloadResult {
  /** The commit the files come from (read from the archive). */
  commit: string | null
  skills: Map<string, SkillFile[]>
  /** Files left out, with the reason. */
  skipped: { path: string; reason: string }[]
}

const USER_AGENT = `panha-skills/${VERSION} (+https://skill.nhebpanha.cyou/docs)`
const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024
const MAX_TAR_BYTES = 200 * 1024 * 1024

/** The repository and ref to use: --repo/--ref, then PANHA_SKILLS_REPO/PANHA_SKILLS_REF, then the defaults. */
export const resolveSource = (flags: { repo?: string; ref?: string }, env = process.env): RegistrySource => {
  const repo = (flags.repo || env.PANHA_SKILLS_REPO || DEFAULT_SKILLS_REPO)
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/\.git$/i, '')
  const ref = (flags.ref || env.PANHA_SKILLS_REF || DEFAULT_SKILLS_BRANCH).trim()
  if (!isValidRepo(repo)) throw new CliError(`"${repo}" is not a GitHub repository. Use owner/name, e.g. ${DEFAULT_SKILLS_REPO}.`, 2)
  if (!isValidRef(ref)) throw new CliError(`"${ref}" is not a valid branch, tag or commit.`, 2)
  return { repo, ref, official: repo.toLowerCase() === DEFAULT_SKILLS_REPO.toLowerCase() }
}

const request = async (url: string, timeoutMs: number): Promise<Response> => {
  try {
    return await fetch(url, { headers: { 'user-agent': USER_AGENT }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) })
  } catch (e) {
    const reason = e instanceof Error && e.name === 'TimeoutError' ? 'timed out' : e instanceof Error ? e.message : String(e)
    throw new CliError(`Could not reach GitHub (${reason}).`, 1, 'Check your internet connection (and proxy settings), then try again.')
  }
}

/** Read a response body, refusing more than `max` bytes. */
const readBody = async (res: Response, max: number): Promise<Uint8Array> => {
  if (Number(res.headers.get('content-length') || 0) > max) throw new CliError('The download is larger than allowed.')
  if (!res.body) return new Uint8Array(await res.arrayBuffer())
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      await reader.cancel().catch(() => {})
      throw new CliError('The download is larger than allowed.')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength }
  return out
}

/** registry/skills.json of the source. */
export const fetchIndex = async (source: RegistrySource): Promise<RegistryIndex> => {
  const res = await request(rawFileUrl(source.repo, source.ref, 'registry/skills.json'), 15_000)
  if (res.status === 404) {
    throw new CliError(`${source.repo}@${source.ref} has no registry/skills.json.`, 1, 'Is the repository name right, and public? Its CI builds the index on every push.')
  }
  if (!res.ok) throw new CliError(`GitHub returned ${res.status} for the skills index.`)
  const index = parseRegistryIndex(new TextDecoder().decode(await readBody(res, 5 * 1024 * 1024)))
  if (!index) throw new CliError(`${source.repo}: registry/skills.json is not a valid skills index.`)
  return index
}

/** A small text file of the repository (e.g. a CHANGELOG.md), or null when it isn't there. */
export const fetchRawText = async (source: RegistrySource, path: string, max = 512 * 1024): Promise<string | null> => {
  const res = await request(rawFileUrl(source.repo, source.ref, path), 15_000)
  if (res.status === 404) return null
  if (!res.ok) throw new CliError(`GitHub returned ${res.status} for ${path}.`)
  return new TextDecoder().decode(await readBody(res, max))
}

/**
 * Download the repository archive once and return the files of each requested skill
 * (skills/<slug>/**). Skills that aren't in the repository are simply absent from the result.
 */
export const downloadSkills = async (source: RegistrySource, slugs: string[]): Promise<DownloadResult> => {
  for (const slug of slugs) if (!SKILL_NAME_PATTERN.test(slug)) throw new CliError(`"${slug}" is not a valid skill name.`, 2)
  const wanted = new Set(slugs)

  const res = await request(archiveUrl(source.repo, source.ref), 60_000)
  if (res.status === 404) throw new CliError(`GitHub has no public repository ${source.repo} with "${source.ref}".`, 1, 'Check --repo and --ref.')
  if (!res.ok) throw new CliError(`GitHub returned ${res.status} for the repository archive.`)
  const gz = await readBody(res, MAX_ARCHIVE_BYTES)

  let tar: Uint8Array
  try {
    tar = gunzipSync(gz, { maxOutputLength: MAX_TAR_BYTES })
  } catch {
    throw new CliError('The repository archive is corrupt or too large.')
  }

  const skillOf = (archivePath: string) => {
    const m = stripArchiveRoot(archivePath).match(/^skills\/([^/]+)\/(.+)$/)
    return m && wanted.has(m[1]!) ? { slug: m[1]!, path: m[2]! } : null
  }

  let parsed
  try {
    parsed = readTar(tar, {
      filter: p => skillOf(p) !== null,
      maxFileBytes: SKILL_LIMITS.maxFileBytes,
      maxTotalBytes: SKILL_LIMITS.maxSkillBytes * Math.max(1, wanted.size),
    })
  } catch (e) {
    throw new CliError(e instanceof TarError ? `Refusing the download: ${e.message}` : 'Could not read the repository archive.')
  }

  const skills = new Map<string, SkillFile[]>()
  const skipped: DownloadResult['skipped'] = []
  for (const entry of parsed.entries) {
    const where = skillOf(entry.path)
    if (!where || entry.type === 'directory') continue
    const shown = `skills/${where.slug}/${where.path}`
    if (entry.type !== 'file') { skipped.push({ path: shown, reason: 'links and special files are never installed' }); continue }
    const problem = unsafeSkillPath(where.path)
    if (problem) { skipped.push({ path: shown, reason: problem }); continue }
    const list = skills.get(where.slug) ?? []
    if (list.length >= SKILL_LIMITS.maxFiles) { skipped.push({ path: shown, reason: 'too many files in the skill' }); continue }
    list.push({ path: where.path, data: entry.data })
    skills.set(where.slug, list)
  }
  // A skill without SKILL.md isn't a skill.
  for (const [slug, files] of skills) if (!files.some(f => f.path === 'SKILL.md')) skills.delete(slug)

  const commit = parsed.comment && /^[0-9a-f]{40}$/.test(parsed.comment) ? parsed.comment : null
  return { commit, skills, skipped }
}
