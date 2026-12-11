import type { H3Event } from 'h3'
import { DEFAULT_SKILLS_BRANCH, DEFAULT_SKILLS_REPO, archiveUrl, isValidRef, isValidRepo } from '#shared/registry'
import { SKILL_LIMITS } from '#shared/skillPath'
import { TarError, readTar, stripArchiveRoot } from '#shared/tar'

/*
 * GitHub access for the skills registry: read the public skills repository, and (admin only)
 * commit to it.
 *
 * Reading downloads the whole repository as one .tar.gz from codeload.github.com: a single
 * request, a consistent snapshot of every file at one commit (the commit id is inside the
 * archive), and no REST API rate limit. Only skills/** and registry/skills.json are kept.
 *
 * Snapshots are cached per server instance:
 *   - with NUXT_GITHUB_TOKEN: every CHECK_MS the branch head is checked with one conditional
 *     API request (a 304 doesn't count against the 5,000/hour limit); the archive is only
 *     downloaded again when the head moved.
 *   - without a token: the archive is downloaded again after STALE_MS (the shared IPs of
 *     serverless hosts make the 60/hour anonymous API limit unusable).
 * Callers get the cached snapshot immediately while a refresh runs in the background
 * (stale-while-revalidate). The GitHub push webhook (server/api/github/webhook.post.ts)
 * refreshes at once. When GitHub fails, the last good snapshot keeps being served.
 *
 * The token never leaves the server: it is only sent to api.github.com.
 */

export interface GitHubSettings {
  /** "owner/name" */
  repo: string
  branch: string
  /** Optional. Read-only access is enough to read; "Contents: write" is needed to publish from /admin. */
  token: string
  /** Optional. Secret of the repository's push webhook. */
  webhookSecret: string
}

export class GitHubError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const USER_AGENT = 'nhebpanha-skills-registry'
const API = 'https://api.github.com'
const CHECK_MS = import.meta.dev ? 15_000 : 60_000
const STALE_MS = import.meta.dev ? 60_000 : 5 * 60_000
const RETRY_MS = 30_000
const MAX_ARCHIVE_BYTES = 20 * 1024 * 1024 // compressed
const MAX_TAR_BYTES = 100 * 1024 * 1024 // uncompressed (zip-bomb guard)

/** The repository the registry reads, or null when GitHub is switched off or misconfigured. */
export const githubSettings = (event?: H3Event): GitHubSettings | null => {
  const config = useRuntimeConfig(event)
  const repo = String(config.public.skillsRepo || DEFAULT_SKILLS_REPO).trim()
  const branch = String(config.public.skillsBranch || DEFAULT_SKILLS_BRANCH).trim()
  if (repo.toLowerCase() === 'off') return null
  if (!isValidRepo(repo) || !isValidRef(branch)) {
    console.error(`[skills] Ignoring the GitHub source: "${repo}" / "${branch}" is not a valid repository and branch.`)
    return null
  }
  return {
    repo,
    branch,
    token: String(config.githubToken || '').trim(),
    webhookSecret: String(config.githubWebhookSecret || '').trim(),
  }
}

/* ------------------------------ Rate limits ------------------------------ */

/** Last rate-limit headers seen from api.github.com (shown in /admin). */
export const apiRateLimit = { limit: null as number | null, remaining: null as number | null, resetAt: null as number | null }

const trackRateLimit = (res: Response) => {
  const n = (h: string) => (res.headers.get(h) === null ? null : Number(res.headers.get(h)))
  if (n('x-ratelimit-limit') !== null) apiRateLimit.limit = n('x-ratelimit-limit')
  if (n('x-ratelimit-remaining') !== null) apiRateLimit.remaining = n('x-ratelimit-remaining')
  if (n('x-ratelimit-reset') !== null) apiRateLimit.resetAt = n('x-ratelimit-reset')! * 1000
}

const rateLimited = () =>
  apiRateLimit.remaining === 0 && apiRateLimit.resetAt !== null && Date.now() < apiRateLimit.resetAt

const apiHeaders = (token: string, accept = 'application/vnd.github+json'): Record<string, string> => ({
  accept,
  'user-agent': USER_AGENT,
  'x-github-api-version': '2022-11-28',
  ...(token ? { authorization: `Bearer ${token}` } : {}),
})

/** Encode each segment of a branch name for a URL path ("feature/x" -> "feature/x" with escapes). */
const refPath = (ref: string) => ref.split('/').map(encodeURIComponent).join('/')

/**
 * Call the GitHub REST API (admin features and head checks). Throws GitHubError with GitHub's
 * message on failure; never retries silently.
 */
export const githubApi = async <T>(settings: GitHubSettings, method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<T> => {
  if (rateLimited()) {
    const minutes = Math.max(1, Math.ceil((apiRateLimit.resetAt! - Date.now()) / 60_000))
    throw new GitHubError(429, `GitHub API rate limit reached. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`)
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...apiHeaders(settings.token), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  })
  trackRateLimit(res)
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: string } | null
    throw new GitHubError(res.status, data?.message ? `GitHub: ${data.message}` : `GitHub returned ${res.status}.`)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

/* ------------------------------- Snapshots ------------------------------- */

export interface RepoSnapshot {
  repo: string
  branch: string
  /** Commit the files come from (read from the archive), null if GitHub didn't say. */
  commit: string | null
  /** When it was downloaded (ms). */
  fetchedAt: number
  /** Repository-relative path -> bytes. Only skills/** and registry/skills.json. */
  files: Map<string, Uint8Array>
}

const readCapped = async (stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array> => {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      await reader.cancel().catch(() => {})
      throw new GitHubError(413, 'The skills repository archive is too large.')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

const keepPath = (archivePath: string) => {
  const rel = stripArchiveRoot(archivePath)
  return rel.startsWith('skills/') || rel === 'registry/skills.json'
}

/** Download the repository at `ref` (branch or commit) and keep the registry's files. */
export const downloadSnapshot = async (settings: GitHubSettings, ref: string): Promise<RepoSnapshot> => {
  const res = await fetch(archiveUrl(settings.repo, ref), {
    headers: { 'user-agent': USER_AGENT },
    redirect: 'follow',
    signal: AbortSignal.timeout(25_000),
  })
  if (res.status === 404) throw new GitHubError(404, `GitHub has no public repository "${settings.repo}" with "${ref}".`)
  if (!res.ok || !res.body) throw new GitHubError(res.status || 502, `GitHub returned ${res.status} for the repository archive.`)
  if (Number(res.headers.get('content-length') || 0) > MAX_ARCHIVE_BYTES) {
    await res.body.cancel().catch(() => {})
    throw new GitHubError(413, 'The skills repository archive is too large.')
  }

  const gz = await readCapped(res.body, MAX_ARCHIVE_BYTES)
  const tarStream = new Blob([gz as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))
  const tar = await readCapped(tarStream as ReadableStream<Uint8Array>, MAX_TAR_BYTES)

  let parsed
  try {
    parsed = readTar(tar, { filter: keepPath, maxFileBytes: SKILL_LIMITS.maxFileBytes, maxTotalBytes: 60 * 1024 * 1024 })
  } catch (e) {
    throw new GitHubError(422, e instanceof TarError ? e.message : 'Could not read the repository archive.')
  }

  const files = new Map<string, Uint8Array>()
  for (const entry of parsed.entries) {
    if (entry.type !== 'file') continue
    const path = stripArchiveRoot(entry.path)
    if (path) files.set(path, entry.data)
  }
  const commit = parsed.comment && /^[0-9a-f]{40}$/.test(parsed.comment) ? parsed.comment : /^[0-9a-f]{40}$/.test(ref) ? ref : null
  return { repo: settings.repo, branch: settings.branch, commit, fetchedAt: Date.now(), files }
}

/** The branch's head commit, with a conditional request (unchanged answers are free). */
let headEtag: { key: string; etag: string; sha: string } | null = null
const fetchHeadSha = async (settings: GitHubSettings): Promise<string> => {
  if (rateLimited()) throw new GitHubError(429, 'GitHub API rate limit reached.')
  const key = `${settings.repo}@${settings.branch}`
  const res = await fetch(`${API}/repos/${settings.repo}/commits/${refPath(settings.branch)}`, {
    headers: {
      ...apiHeaders(settings.token, 'application/vnd.github.sha'),
      ...(headEtag?.key === key ? { 'if-none-match': headEtag.etag } : {}),
    },
    signal: AbortSignal.timeout(10_000),
  })
  trackRateLimit(res)
  if (res.status === 304 && headEtag?.key === key) return headEtag.sha
  if (!res.ok) throw new GitHubError(res.status, `GitHub returned ${res.status} for the branch head.`)
  const sha = (await res.text()).trim()
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new GitHubError(502, 'GitHub sent an unexpected branch head.')
  const etag = res.headers.get('etag')
  headEtag = etag ? { key, etag, sha } : null
  return sha
}

interface SnapshotState {
  key: string
  snapshot: RepoSnapshot | null
  /** When the snapshot was last confirmed current (or a failure was recorded). */
  checkedAt: number
  /** Last failure, shown in /admin; cleared on success. */
  error: string | null
  inflight: Promise<RepoSnapshot | null> | null
}

let state: SnapshotState | null = null

const freshFor = (settings: GitHubSettings) => (settings.token ? CHECK_MS : STALE_MS)

const refresh = (settings: GitHubSettings, s: SnapshotState): Promise<RepoSnapshot | null> => {
  s.inflight ??= (async () => {
    try {
      let snapshot: RepoSnapshot
      if (settings.token) {
        const head = await fetchHeadSha(settings)
        if (s.snapshot && s.snapshot.commit === head) {
          s.checkedAt = Date.now()
          s.error = null
          return s.snapshot
        }
        snapshot = await downloadSnapshot(settings, head)
      } else {
        snapshot = await downloadSnapshot(settings, settings.branch)
      }
      if (state === s) {
        s.snapshot = snapshot
        s.checkedAt = Date.now()
        s.error = null
        onSnapshotChange()
      }
      return snapshot
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      console.error(`[skills] GitHub (${settings.repo}@${settings.branch}): ${message}`)
      s.error = message
      // Keep serving the last good snapshot; try again in RETRY_MS.
      s.checkedAt = Date.now() - freshFor(settings) + RETRY_MS
      return s.snapshot
    } finally {
      s.inflight = null
    }
  })()
  return s.inflight
}

/** Things to clear when the repository content changes (the merged registry). */
const listeners = new Set<() => void>()
export const onRepoChange = (fn: () => void) => listeners.add(fn)
const onSnapshotChange = () => listeners.forEach(fn => fn())

/** Keep background work alive after the response (Nitro's event.waitUntil; Workers need it). */
const keepAlive = (event: H3Event | undefined, promise: Promise<unknown>) => {
  try { event?.waitUntil?.(promise.catch(() => {})) } catch { /* not supported here */ }
}

/**
 * The current repository snapshot, or null when GitHub is off or has never answered.
 * `wait: true` waits for a refresh when the cache is stale (webhook, admin "Refresh").
 */
export const loadRepoSnapshot = async (event?: H3Event, opts: { wait?: boolean; force?: boolean } = {}): Promise<RepoSnapshot | null> => {
  const settings = githubSettings(event)
  if (!settings) return null
  const key = `${settings.repo}@${settings.branch}`
  if (!state || state.key !== key) state = { key, snapshot: null, checkedAt: 0, error: null, inflight: null }
  const s = state

  if (opts.force) s.checkedAt = 0
  const stale = Date.now() - s.checkedAt >= freshFor(settings)
  if (!stale) return s.snapshot
  const pending = refresh(settings, s)
  if (!s.snapshot || opts.wait) return pending
  keepAlive(event, pending)
  return s.snapshot
}

/** For /admin: what the cache holds and the last error. */
export const repoSnapshotStatus = () => ({
  commit: state?.snapshot?.commit ?? null,
  fetchedAt: state?.snapshot ? new Date(state.snapshot.fetchedAt).toISOString() : null,
  checkedAt: state?.checkedAt ? new Date(state.checkedAt).toISOString() : null,
  error: state?.error ?? null,
  rateLimit: { ...apiRateLimit, resetAt: apiRateLimit.resetAt ? new Date(apiRateLimit.resetAt).toISOString() : null },
})

/* -------------------------------- Writing -------------------------------- */

export interface FileChange {
  /** Repository-relative path. */
  path: string
  /** New UTF-8 content, or null to delete the file. */
  content: string | null
}

/**
 * Commit `changes` to the branch as one commit (Git Data API: tree -> commit -> fast-forward
 * the branch). If someone pushed in between, GitHub refuses the fast-forward and this throws
 * a 409, so nothing is ever overwritten.
 */
export const commitFiles = async (settings: GitHubSettings, message: string, changes: FileChange[], baseSha?: string) => {
  if (!settings.token) {
    throw new GitHubError(503, 'Publishing to GitHub needs NUXT_GITHUB_TOKEN (a fine-grained token with "Contents: read and write" on the skills repository).')
  }
  const { repo, branch } = settings
  const head = baseSha ?? (await githubApi<{ object: { sha: string } }>(settings, 'GET', `/repos/${repo}/git/ref/heads/${refPath(branch)}`)).object.sha
  const base = await githubApi<{ tree: { sha: string } }>(settings, 'GET', `/repos/${repo}/git/commits/${head}`)
  const tree = await githubApi<{ sha: string }>(settings, 'POST', `/repos/${repo}/git/trees`, {
    base_tree: base.tree.sha,
    tree: changes.map(c =>
      c.content === null
        ? { path: c.path, mode: '100644', type: 'blob', sha: null }
        : { path: c.path, mode: '100644', type: 'blob', content: c.content },
    ),
  })
  const commit = await githubApi<{ sha: string; html_url: string }>(settings, 'POST', `/repos/${repo}/git/commits`, {
    message,
    tree: tree.sha,
    parents: [head],
  })
  try {
    await githubApi(settings, 'PATCH', `/repos/${repo}/git/refs/heads/${refPath(branch)}`, { sha: commit.sha, force: false })
  } catch (e) {
    if (e instanceof GitHubError && e.status === 422) {
      throw new GitHubError(409, 'The repository changed while publishing. Refresh and try again.')
    }
    throw e
  }
  return { sha: commit.sha, url: commit.html_url || `https://github.com/${repo}/commit/${commit.sha}` }
}

/** Every file under `prefix` at the branch head (path and blob sha), and that head (to commit on top of). */
export const listRepoFiles = async (settings: GitHubSettings, prefix: string) => {
  const head = (await githubApi<{ object: { sha: string } }>(settings, 'GET', `/repos/${settings.repo}/git/ref/heads/${refPath(settings.branch)}`)).object.sha
  const tree = await githubApi<{ tree: { path: string; type: string; sha: string }[]; truncated: boolean }>(
    settings, 'GET', `/repos/${settings.repo}/git/trees/${head}?recursive=1`,
  )
  if (tree.truncated) throw new GitHubError(507, 'The repository is too large to list in one request.')
  const files = tree.tree.filter(t => t.type === 'blob' && t.path.startsWith(prefix)).map(t => ({ path: t.path, sha: t.sha }))
  return { head, files, paths: files.map(f => f.path) }
}

/** A file's text at the branch head, or null when it doesn't exist. */
export const readRepoFile = async (settings: GitHubSettings, path: string, ref?: string): Promise<string | null> => {
  try {
    const encoded = path.split('/').map(encodeURIComponent).join('/')
    const data = await githubApi<{ content?: string; encoding?: string }>(
      settings, 'GET', `/repos/${settings.repo}/contents/${encoded}${ref ? `?ref=${encodeURIComponent(ref)}` : `?ref=${encodeURIComponent(settings.branch)}`}`,
    )
    if (data.encoding !== 'base64' || typeof data.content !== 'string') return null
    const bin = atob(data.content.replace(/\n/g, ''))
    return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null
    throw e
  }
}

/* -------------------------------- Webhook -------------------------------- */

const hexToBytes = (hex: string) => {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

/** Check GitHub's X-Hub-Signature-256 header (HMAC-SHA256 of the raw body, constant-time). */
export const verifyWebhookSignature = async (secret: string, body: Uint8Array, header: string | undefined) => {
  const m = header?.match(/^sha256=([0-9a-f]{64})$/i)
  if (!secret || !m) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  return crypto.subtle.verify('HMAC', key, hexToBytes(m[1]!.toLowerCase()) as BufferSource, body as BufferSource)
}

/** Turn a GitHubError (or anything else) into an HTTP error for the API. */
export const githubHttpError = (e: unknown) => {
  if (e instanceof GitHubError) {
    const status = e.status >= 400 && e.status < 600 ? e.status : 502
    // 401/403 from GitHub mean the server's token is wrong, not the admin's session.
    const statusCode = status === 401 || status === 403 ? 502 : status
    return createError({ statusCode, statusMessage: 'GitHub error', message: e.message })
  }
  return e instanceof Error && 'statusCode' in e ? e : createError({ statusCode: 500, statusMessage: 'Server error', message: e instanceof Error ? e.message : String(e) })
}
