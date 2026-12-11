import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parseRegistryIndex, type RegistryIndex, type RegistryIndexSkill } from '#shared/registry'
import { log } from '../ui'
import { fetchIndex, type RegistrySource } from './github'

/*
 * The skills index (registry/skills.json): fetched from GitHub on every command that needs it,
 * with a copy kept in ~/.panha-skills/cache so `list`, `search` and `info` still work offline.
 */

export const cacheDir = (home = homedir()) => join(home, '.panha-skills', 'cache')

const cacheFile = (source: RegistrySource, home?: string) =>
  join(cacheDir(home), `${source.repo.replace('/', '__')}@${source.ref.replace(/[^A-Za-z0-9._-]/g, '_')}.json`)

export interface LoadedIndex {
  index: RegistryIndex
  /** True when GitHub couldn't be reached and the cached copy is used. */
  offline: boolean
}

export const loadIndex = async (source: RegistrySource, home?: string): Promise<LoadedIndex> => {
  const file = cacheFile(source, home)
  try {
    const index = await fetchIndex(source)
    try {
      await mkdir(cacheDir(home), { recursive: true })
      await writeFile(`${file}.tmp`, JSON.stringify(index))
      await rename(`${file}.tmp`, file)
    } catch { /* the cache is optional */ }
    return { index, offline: false }
  } catch (error) {
    const cached = await readFile(file, 'utf8').then(parseRegistryIndex).catch(() => null)
    if (!cached) throw error
    log.warn(`GitHub is unreachable: using the skills index cached on ${cached.generatedAt.slice(0, 10) || 'an earlier run'}.`)
    return { index: cached, offline: true }
  }
}

export const findIndexSkill = (index: RegistryIndex, slug: string) => index.skills.find(s => s.name === slug)

/**
 * Every word of `query` must match the name, title, tags, category or description. Results are
 * ordered by where the words matched (name and title first). An empty query returns everything.
 */
export const searchIndex = (index: RegistryIndex, query: string): RegistryIndexSkill[] => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  if (!terms.length) return [...index.skills].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || a.name.localeCompare(b.name))
  const scored: { skill: RegistryIndexSkill; score: number }[] = []
  for (const skill of index.skills) {
    let score = 0
    let all = true
    for (const term of terms) {
      const hit =
        (skill.name.includes(term) ? 6 : 0) +
        (skill.title.toLowerCase().includes(term) ? 5 : 0) +
        (skill.tags.some(t => t.toLowerCase().includes(term)) ? 4 : 0) +
        ((skill.category ?? '').toLowerCase().includes(term) ? 3 : 0) +
        (skill.description.toLowerCase().includes(term) ? 2 : 0)
      if (!hit) { all = false; break }
      score += hit
    }
    if (all) scored.push({ skill, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name)).map(s => s.skill)
}

/** "Did you mean" for a mistyped name: the closest names by edit distance. */
export const suggestNames = (index: RegistryIndex, name: string, max = 3): string[] => {
  const distance = (a: string, b: string) => {
    const dp = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
      let prev = dp[0]!
      dp[0] = i
      for (let j = 1; j <= b.length; j++) {
        const tmp = dp[j]!
        dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
        prev = tmp
      }
    }
    return dp[b.length]!
  }
  return index.skills
    .map(s => ({ name: s.name, d: s.name.includes(name) || name.includes(s.name) ? 0 : distance(name, s.name) }))
    .filter(s => s.d <= Math.max(3, Math.floor(name.length / 3)))
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map(s => s.name)
}
