import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { AGENTS, agentDirLabel, findAgent, type AgentDefinition, type AgentScope } from '#shared/agents'
import { CLI_PACKAGE, SKILLS_SITE_ORIGIN, type RegistryIndexSkill } from '#shared/registry'
import { isNewer } from '#shared/semver'
import { SKILL_NAME_PATTERN } from '#shared/skillPath'
import { agentSkillsDir, detectAgents, parseAgentFlag, type Env } from '../agents'
import type { Flags } from '../args'
import { readLock, type LockEntry, type Lockfile } from '../lockfile'
import { resolveSource, type RegistrySource } from '../services/github'
import { folderState, isModified, skillFolder } from '../services/installer'
import { CliError, c, isInteractive, log, multiselect, select, table, truncate } from '../ui'

/* Helpers several commands share: skill names, scope and agent choice. */

export interface CommandContext {
  positionals: string[]
  flags: Flags
  env: Env
}

/** Skill names from positionals and --skill, validated and de-duplicated. */
export const skillNames = (ctx: CommandContext): string[] => {
  const names = [...ctx.positionals, ...ctx.flags.skill].map(s => s.trim().toLowerCase()).filter(Boolean)
  for (const name of names) {
    if (!SKILL_NAME_PATTERN.test(name) || name.length > 64) {
      throw new CliError(`"${name}" is not a valid skill name.`, 2, 'Skill names use lowercase letters, digits and single hyphens, e.g. flutter-development.')
    }
  }
  return [...new Set(names)]
}

const looksLikeRepo = (arg: string) => arg.includes('/')

/**
 * The repository and skill names of a command. Like `npx skills add owner/repo --skill x`, a
 * positional "owner/repo" (or GitHub URL) picks the repository; --repo does the same.
 */
export const sourceAndNames = (ctx: CommandContext): { source: RegistrySource; names: string[] } => {
  const repos = ctx.positionals.filter(looksLikeRepo)
  if (repos.length > 1 || (repos.length && ctx.flags.repo)) {
    throw new CliError('Give one repository: either owner/repo or --repo, not both.', 2)
  }
  const source = resolveSource({ repo: repos[0] ?? ctx.flags.repo, ref: ctx.flags.ref }, ctx.env.env)
  const names = skillNames({ ...ctx, positionals: ctx.positionals.filter(p => !looksLikeRepo(p)) })
  return { source, names }
}

/** --global, else ask in a terminal, else "project". */
export const chooseScope = async (ctx: CommandContext, ask = true): Promise<AgentScope> => {
  if (ctx.flags.global) return 'global'
  if (!ask || ctx.flags.yes || !isInteractive()) return 'project'
  return (await select('Install for this project or for every project?', [
    { value: 'project', label: 'This project', hint: ctx.env.cwd, selected: true },
    { value: 'global', label: 'Globally', hint: 'your home folder, all projects' },
  ])) as AgentScope
}

/**
 * The agents to install into: --agent, else a prompt with detected agents preselected, else
 * (non-interactive) the detected agents. Errors when nothing is detected and no --agent is given.
 */
export const chooseAgents = async (ctx: CommandContext, scope: AgentScope): Promise<AgentDefinition[]> => {
  if (ctx.flags.agent.length) return parseAgentFlag(ctx.flags.agent)
  const detected = detectAgents(ctx.env, scope)
  if (!isInteractive() || ctx.flags.yes) {
    if (detected.length) return detected
    throw new CliError(
      'No AI coding agent detected, so the install location is unclear.',
      2,
      `Pass --agent, e.g. --agent claude-code or --agent universal (.agents/skills). Supported: ${AGENTS.map(a => a.id).join(', ')}.`,
    )
  }
  const preselect = detected.length ? detected : AGENTS.filter(a => a.id === 'claude-code' || a.id === 'universal')
  const ids = await multiselect('Install for which agents?', AGENTS.map(a => ({
    value: a.id,
    label: `${a.name}${detected.includes(a) ? c.green(' (detected)') : ''}`,
    hint: agentDirLabel(a, scope),
    selected: preselect.includes(a),
  })))
  return parseAgentFlag(ids)
}

/* ------------------------------ Installed skills ------------------------------ */

export type CopyStatus = 'ok' | 'modified' | 'missing' | 'blocked' | 'untracked'

/** One skill folder on disk, and the agents that read it. */
export interface InstalledCopy {
  slug: string
  scope: AgentScope
  agents: AgentDefinition[]
  /** The agents' skills folder, and the skill folder inside it. */
  dir: string
  folder: string
  /** The lockfile entry when panha-skills installed it. */
  entry?: LockEntry
  /**
   * ok: as installed. modified: files edited, added or deleted since. missing: in the lockfile
   * but gone. blocked: a link or file is where the folder should be. untracked: a skill folder
   * panha-skills didn't install (another tool, or by hand).
   */
  status: CopyStatus
}

/**
 * Every skill folder of `scope`: those in the lockfile (at the location each agent reads now),
 * then any other skill folder found in the agents' skills folders.
 */
export const findInstalled = async (env: Env, scope: AgentScope, lock: Lockfile): Promise<InstalledCopy[]> => {
  const copies = new Map<string, InstalledCopy>()
  const add = (copy: Omit<InstalledCopy, 'agents'>, agent: AgentDefinition) => {
    const existing = copies.get(copy.folder)
    if (existing) {
      if (!existing.agents.includes(agent)) existing.agents.push(agent)
    } else {
      copies.set(copy.folder, { ...copy, agents: [agent] })
    }
  }

  for (const [slug, entry] of Object.entries(lock.skills)) {
    for (const agentId of Object.keys(entry.agents)) {
      const agent = findAgent(agentId)
      if (!agent) continue
      const dir = agentSkillsDir(agent, scope, env)
      const folder = skillFolder(dir, slug)
      if (!copies.has(folder)) {
        const state = await folderState(folder)
        const status: CopyStatus =
          state === 'missing' ? 'missing'
            : state !== 'folder' ? 'blocked'
              : (await isModified(folder, entry.files)) ? 'modified' : 'ok'
        add({ slug, scope, dir, folder, entry, status }, agent)
      } else {
        add(copies.get(folder)!, agent)
      }
    }
  }

  for (const agent of AGENTS) {
    const dir = agentSkillsDir(agent, scope, env)
    const names = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const d of names) {
      if (!d.isDirectory() || !SKILL_NAME_PATTERN.test(d.name) || d.name.length > 64) continue
      const folder = join(dir, d.name)
      if (copies.has(folder)) {
        // A shared folder (.agents/skills) read by an agent that isn't in the lockfile entry.
        const copy = copies.get(folder)!
        if (copy.status === 'untracked' && !copy.agents.includes(agent)) copy.agents.push(agent)
        continue
      }
      if ((await folderState(join(folder, 'SKILL.md'))) !== 'not-a-folder') continue // no regular SKILL.md file
      add({ slug: d.name, scope, dir, folder, status: 'untracked' }, agent)
    }
  }

  return [...copies.values()].sort((a, b) => a.slug.localeCompare(b.slug) || a.folder.localeCompare(b.folder))
}

export const STATUS_LABEL: Record<CopyStatus, (s: string) => string> = {
  ok: s => c.green(s),
  modified: s => c.yellow(s),
  missing: s => c.red(s),
  blocked: s => c.red(s),
  untracked: s => c.dim(s),
}

/* ------------------------------ Catalog output ------------------------------ */

/** Installed versions per skill, from both lockfiles: "flutter-development" -> [{ scope, version }]. */
export const lockedVersions = async (env: Env) => {
  const out = new Map<string, { scope: AgentScope; version: string }[]>()
  for (const scope of ['project', 'global'] as const) {
    const lock = await readLock(scope, env)
    for (const [slug, entry] of Object.entries(lock.skills)) {
      out.set(slug, [...(out.get(slug) ?? []), { scope, version: entry.version }])
    }
  }
  return out
}

/** The skill's page on the website (only for the official registry). */
export const skillPageUrl = (source: RegistrySource, slug: string) => (source.official ? `${SKILLS_SITE_ORIGIN}/${slug}` : null)

export const catalogJson = (source: RegistrySource, skill: RegistryIndexSkill, installed: { scope: AgentScope; version: string }[] = []) => ({
  name: skill.name,
  title: skill.title,
  version: skill.version,
  description: skill.description,
  category: skill.category ?? null,
  tags: skill.tags,
  author: skill.author ?? null,
  license: skill.license ?? null,
  featured: !!skill.featured,
  updatedAt: skill.updatedAt ?? null,
  repository: source.repo,
  url: skillPageUrl(source, skill.name),
  install: source.official ? `npx ${CLI_PACKAGE} add ${skill.name}` : `npx ${CLI_PACKAGE} add ${source.repo} --skill ${skill.name}`,
  installed,
})

/** name · version · category · description, sized to the terminal. */
export const printCatalog = (skills: RegistryIndexSkill[], installed: Map<string, { scope: AgentScope; version: string }[]>) => {
  const width = Math.max(60, Math.min(process.stdout.columns || 100, 140))
  const rows = skills.map(s => {
    const here = installed.get(s.name) ?? []
    const mark = here.length
      ? c.green(`✔ ${here.map(h => (isNewer(s.version, h.version) ? c.yellow(`${h.scope} v${h.version}`) : h.scope)).join(', ')}`)
      : ''
    return [
      `${c.bold(s.name)}${s.featured ? c.yellow(' ★') : ''}`,
      c.dim(`v${s.version}`),
      s.category ?? '',
      mark,
    ]
  })
  const lines = table(rows).split('\n')
  skills.forEach((s, i) => {
    log.plain(lines[i])
    log.plain(`  ${c.dim(truncate(s.description.replace(/\s+/g, ' '), width - 4))}`)
  })
}
