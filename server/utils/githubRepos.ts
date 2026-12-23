import type { H3Event } from 'h3'

/*
 * Public GitHub repositories of the portfolio owner, for the chatbot.
 *
 * The account comes from the profile's GitHub link (/admin -> Website -> Profile), so there is
 * nothing extra to keep up to date. It reads GET /users/<name>/repos, which only ever lists
 * public repositories, even with a token. Forks are left out.
 *
 * Cached per server instance for an hour; after that the old list is served while a new one
 * loads (stale-while-revalidate). Without NUXT_GITHUB_TOKEN GitHub allows 60 requests an hour
 * per IP, which shared serverless IPs can use up: the bot then answers without the list.
 */

export interface PublicRepo {
  name: string
  description: string
  url: string
  homepage: string
  language: string
  topics: string[]
  stars: number
  /** ISO date of the last push */
  pushedAt: string
  archived: boolean
}

const CACHE_MS = 60 * 60_000
const RETRY_MS = 10 * 60_000
const TIMEOUT_MS = 2_500
const MAX_REPOS = 40

/** "https://github.com/panhanheb" -> "panhanheb"; anything else (a repository, another site) -> null. */
export const githubUsernameFromUrl = (url: string | undefined | null): string | null => {
  const m = String(url ?? '').trim().match(/^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/?$/i)
  return m ? m[1]! : null
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const httpUrl = (v: unknown) => (typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim()) ? v.trim().slice(0, 300) : '')

/** GitHub's JSON as a list of the owner's public, non-fork repositories: most starred, then most recently pushed. */
export const parsePublicRepos = (json: unknown, username: string): PublicRepo[] => {
  if (!Array.isArray(json)) return []
  const owner = username.toLowerCase()
  return json
    .filter((r: any) => r && r.private === false && r.fork !== true && String(r.owner?.login ?? '').toLowerCase() === owner)
    .map((r: any): PublicRepo => ({
      name: text(r.name, 100),
      description: text(r.description, 300),
      url: httpUrl(r.html_url),
      homepage: httpUrl(r.homepage),
      language: text(r.language, 40),
      topics: Array.isArray(r.topics) ? r.topics.filter((t: unknown): t is string => typeof t === 'string').slice(0, 10).map((t: string) => t.slice(0, 40)) : [],
      stars: Number.isFinite(r.stargazers_count) ? Number(r.stargazers_count) : 0,
      pushedAt: text(r.pushed_at, 30),
      archived: r.archived === true,
    }))
    .filter(r => r.name && r.url.startsWith(`https://github.com/`))
    .sort((a, b) => b.stars - a.stars || b.pushedAt.localeCompare(a.pushedAt))
    .slice(0, MAX_REPOS)
}

const cache = new Map<string, { at: number; ok: boolean; repos: PublicRepo[] }>()
const pending = new Map<string, Promise<PublicRepo[]>>()

const fetchRepos = (username: string, token: string): Promise<PublicRepo[]> => {
  const running = pending.get(username)
  if (running) return running
  const job = (async () => {
    try {
      const res = await fetch(`https://api.github.com/users/${username}/repos?type=owner&sort=pushed&per_page=100`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'nhebpanha-portfolio-chat',
          // The token only ever goes to api.github.com.
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: AbortSignal.timeout(8_000),
      })
      if (!res.ok) throw new Error(`GitHub ${res.status}`)
      const repos = parsePublicRepos(await res.json(), username)
      cache.set(username, { at: Date.now(), ok: true, repos })
      return repos
    } catch (err: any) {
      console.warn(`Chatbot: could not list GitHub repositories for ${username}:`, err?.message || err)
      const old = cache.get(username)
      // Keep the last good list; try again after RETRY_MS instead of on every message.
      cache.set(username, { at: Date.now() - CACHE_MS + RETRY_MS, ok: old?.ok ?? false, repos: old?.repos ?? [] })
      return old?.repos ?? []
    } finally {
      pending.delete(username)
    }
  })()
  pending.set(username, job)
  return job
}

/**
 * Public repositories for the profile's GitHub link ([] when there is none or GitHub fails).
 * Waits at most TIMEOUT_MS on a cold cache; the download carries on in the background.
 */
export const loadPublicRepos = async (event: H3Event, githubUrl: string | undefined): Promise<PublicRepo[]> => {
  const username = githubUsernameFromUrl(githubUrl)
  if (!username) return []
  const key = username.toLowerCase()
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.repos

  const token = String(useRuntimeConfig(event).githubToken || '').trim()
  const job = fetchRepos(key, token)
  try { event.waitUntil?.(job.catch(() => {})) } catch { /* not supported here */ }
  if (cached) return cached.repos
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([
    job,
    new Promise<PublicRepo[]>(resolve => { timer = setTimeout(() => resolve([]), TIMEOUT_MS) }),
  ]).finally(() => clearTimeout(timer))
}
