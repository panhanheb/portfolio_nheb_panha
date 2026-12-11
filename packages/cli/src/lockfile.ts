import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { isValidRef, isValidRepo } from '#shared/registry'
import { SKILL_NAME_PATTERN } from '#shared/skillPath'
import { AGENT_IDS } from '#shared/agents'
import type { AgentScope } from '#shared/agents'
import type { Env } from './agents'

/*
 * What panha-skills installed, per scope:
 *   project  ./panha-skills.lock.json          (commit it so teammates get the same skills)
 *   global   ~/.panha-skills/lock.json
 * For each skill: version, source repository and commit, where it went for each agent, and
 * the SHA-256 of every file written, so `update` and `remove` can tell when you edited a file.
 */

export interface LockEntry {
  version: string
  repo: string
  ref: string
  commit: string | null
  installedAt: string
  updatedAt: string
  /** agent id -> skill folder, relative to the scope root (or absolute when outside it). */
  agents: Record<string, string>
  /** path inside the skill folder -> sha256 */
  files: Record<string, string>
}

export interface Lockfile {
  lockfileVersion: 1
  skills: Record<string, LockEntry>
}

export const scopeRoot = (scope: AgentScope, env: Env) => (scope === 'project' ? env.cwd : env.home)

export const lockPath = (scope: AgentScope, env: Env) =>
  scope === 'project' ? join(env.cwd, 'panha-skills.lock.json') : join(env.home, '.panha-skills', 'lock.json')

const emptyLock = (): Lockfile => ({ lockfileVersion: 1, skills: {} })

const isRecordOf = (v: unknown, check: (k: string, val: unknown) => boolean): v is Record<string, string> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, val]) => check(k, val))

/** Read a lockfile; entries that don't look right are dropped rather than trusted. */
export const readLock = async (scope: AgentScope, env: Env): Promise<Lockfile> => {
  let raw: any
  try {
    raw = JSON.parse(await readFile(lockPath(scope, env), 'utf8'))
  } catch {
    return emptyLock()
  }
  const lock = emptyLock()
  if (!raw || raw.lockfileVersion !== 1 || typeof raw.skills !== 'object') return lock
  for (const [slug, e] of Object.entries<any>(raw.skills)) {
    if (!SKILL_NAME_PATTERN.test(slug) || !e || typeof e !== 'object') continue
    if (typeof e.version !== 'string' || !isValidRepo(String(e.repo)) || !isValidRef(String(e.ref))) continue
    if (!isRecordOf(e.agents, (k, v) => AGENT_IDS.includes(k) && typeof v === 'string' && v.length < 1000)) continue
    if (!isRecordOf(e.files, (k, v) => typeof k === 'string' && typeof v === 'string' && /^[0-9a-f]{64}$/.test(v))) continue
    lock.skills[slug] = {
      version: e.version.slice(0, 50),
      repo: e.repo,
      ref: e.ref,
      commit: typeof e.commit === 'string' && /^[0-9a-f]{40}$/.test(e.commit) ? e.commit : null,
      installedAt: String(e.installedAt ?? ''),
      updatedAt: String(e.updatedAt ?? ''),
      agents: e.agents,
      files: e.files,
    }
  }
  return lock
}

export const writeLock = async (scope: AgentScope, env: Env, lock: Lockfile) => {
  const file = lockPath(scope, env)
  const sorted: Lockfile = {
    lockfileVersion: 1,
    skills: Object.fromEntries(Object.entries(lock.skills).sort(([a], [b]) => a.localeCompare(b))),
  }
  await mkdir(dirname(file), { recursive: true })
  await writeFile(`${file}.tmp`, `${JSON.stringify(sorted, null, 2)}\n`)
  await rename(`${file}.tmp`, file)
}

/** Store a folder relative to the scope root, with forward slashes (portable across machines). */
export const toLockPath = (scope: AgentScope, env: Env, absolute: string) => {
  const rel = relative(scopeRoot(scope, env), absolute)
  return rel.startsWith('..') || isAbsolute(rel) ? absolute : rel.split(sep).join('/')
}

export const fromLockPath = (scope: AgentScope, env: Env, stored: string) =>
  isAbsolute(stored) ? resolve(stored) : resolve(scopeRoot(scope, env), ...stored.split('/'))
