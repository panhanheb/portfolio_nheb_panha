import type { AgentDefinition, AgentScope } from '#shared/agents'
import { checkSkillFile } from '#shared/skillFormat'
import { isScriptFile } from '#shared/skillPath'
import { agentSkillsDir } from '../agents'
import { fromLockPath, readLock, toLockPath, writeLock, type Lockfile } from '../lockfile'
import { downloadSkills, type RegistrySource, type SkillFile } from '../services/github'
import { folderState, hashFiles, isModified, skillFolder, writeSkillFolder } from '../services/installer'
import { findIndexSkill, loadIndex, suggestNames } from '../services/registry'
import { reportInstall, telemetryEnabled } from '../services/telemetry'
import { CliError, c, confirm, formatBytes, isInteractive, log, multiselect } from '../ui'
import { chooseAgents, chooseScope, sourceAndNames, type CommandContext } from './shared'

/*
 * npx panha-skills add <skill...> [--agent <ids>] [--global] [--yes] [--force] [--repo owner/name] [--ref branch]
 * npx panha-skills add owner/repo --skill <name>       (the same form as `npx skills add`)
 *
 * Downloads the skills from the GitHub repository (one archive), validates each SKILL.md,
 * and writes each skill into every chosen agent's skills folder. Existing folders are only
 * replaced when they are an unchanged earlier install, or with your permission (--force).
 */

const strictUtf8 = new TextDecoder('utf-8', { fatal: true })

export interface ValidatedSkill {
  slug: string
  version: string
  title: string
  files: SkillFile[]
  warnings: string[]
}

/** Check a downloaded skill; returns why it can't be installed as a string. */
export const validateDownloaded = (slug: string, files: SkillFile[]): ValidatedSkill | string => {
  const skillMd = files.find(f => f.path === 'SKILL.md')
  if (!skillMd) return 'it has no SKILL.md'
  let text: string
  try { text = strictUtf8.decode(skillMd.data) } catch { return 'SKILL.md is not valid UTF-8 text' }
  const check = checkSkillFile(text, slug)
  if (check.errors.length) return `invalid SKILL.md: ${check.errors[0]}`
  return {
    slug,
    version: check.parsed.meta.version ?? '1.0.0',
    title: check.parsed.title ?? slug,
    files,
    warnings: check.warnings,
  }
}

export interface InstallOutcome {
  written: { agent: AgentDefinition; dest: string }[]
  skipped: { agent: AgentDefinition; dest: string; reason: string }[]
}

/**
 * Write one validated skill for each agent (agents sharing a folder are written once) and
 * record it in the lockfile (`lock` is changed in place; the caller writes it).
 */
export const installSkill = async (opts: {
  ctx: CommandContext
  scope: AgentScope
  agents: AgentDefinition[]
  skill: ValidatedSkill
  source: RegistrySource
  commit: string | null
  lock: Lockfile
}): Promise<InstallOutcome> => {
  const { ctx, scope, skill, lock } = opts
  const env = ctx.env
  const entry = lock.skills[skill.slug]
  const newHashes = hashFiles(skill.files)
  const outcome: InstallOutcome = { written: [], skipped: [] }

  // Codex and "universal" both use .agents/skills: one folder, several agents.
  const byDest = new Map<string, { dir: string; agents: AgentDefinition[] }>()
  for (const agent of opts.agents) {
    const dir = agentSkillsDir(agent, scope, env)
    const dest = skillFolder(dir, skill.slug)
    const group = byDest.get(dest) ?? { dir, agents: [] }
    group.agents.push(agent)
    byDest.set(dest, group)
  }

  for (const [dest, { dir, agents }] of byDest) {
    const label = toLockPath(scope, env, dest)
    const skip = (reason: string) => agents.forEach(agent => outcome.skipped.push({ agent, dest, reason }))
    const state = await folderState(dest)
    if (state === 'symlink' || state === 'not-a-folder') {
      skip(state === 'symlink' ? 'it is a symbolic link (left alone)' : 'a file with that name is in the way')
      continue
    }
    if (state === 'folder') {
      const ours = !!entry && Object.values(entry.agents).some(p => fromLockPath(scope, env, p) === dest)
      const modified = !ours || (await isModified(dest, entry!.files))
      const identical = ours && !modified && JSON.stringify(entry!.files) === JSON.stringify(newHashes)
      if (identical && !ctx.flags.force) {
        skip(`already installed (v${entry!.version}), nothing changed`)
        continue
      }
      if (modified && !ctx.flags.force) {
        const why = ours ? 'has local changes' : 'was not installed by panha-skills'
        if (isInteractive() && !ctx.flags.yes) {
          const ok = await confirm(`${c.bold(label)} already exists and ${why}. Replace it?`, false)
          if (!ok) { skip(`${why}, kept as it is`); continue }
        } else {
          skip(`${why}; use --force to replace it`)
          continue
        }
      }
    }
    await writeSkillFolder(dir, dest, skill.files)
    agents.forEach(agent => outcome.written.push({ agent, dest }))
  }

  if (outcome.written.length) {
    const now = new Date().toISOString()
    const agentsMap = { ...(entry?.agents ?? {}) }
    for (const { agent, dest } of outcome.written) agentsMap[agent.id] = toLockPath(scope, env, dest)
    lock.skills[skill.slug] = {
      version: skill.version,
      repo: opts.source.repo,
      ref: opts.source.ref,
      commit: opts.commit,
      installedAt: entry?.installedAt || now,
      updatedAt: now,
      agents: agentsMap,
      files: newHashes,
    }
  }
  return outcome
}

export const printOutcome = (slug: string, version: string, outcome: InstallOutcome) => {
  for (const { agent, dest } of outcome.written) log.success(`${c.bold(slug)} ${c.dim(`v${version}`)} → ${agent.name} ${c.dim(dest)}`)
  for (const { agent, reason } of outcome.skipped) log.warn(`${slug} for ${agent.name}: skipped, ${reason}.`)
}

export const addCommand = async (ctx: CommandContext): Promise<number> => {
  const { source, names: named } = sourceAndNames(ctx)
  let names = named

  let index = null
  try {
    index = (await loadIndex(source, ctx.env.home)).index
  } catch (e) {
    // The archive is the source of truth; the index only helps with names and prompts.
    if (!names.length) throw e
    log.warn(`Could not read the skills index (${e instanceof Error ? e.message : e}). Installing straight from the repository.`)
  }

  if (!names.length) {
    if (!index || !isInteractive()) {
      throw new CliError('Name the skills to add.', 2, 'Example: npx panha-skills add flutter-development   (see `npx panha-skills list`)')
    }
    names = await multiselect('Which skills do you want to add?', index.skills.map(s => ({
      value: s.name,
      label: `${s.name} ${c.dim(`v${s.version}`)}`,
      hint: s.category ?? '',
    })))
  }

  const scope = await chooseScope(ctx)
  const agents = await chooseAgents(ctx, scope)
  log.step(`Downloading ${names.join(', ')} from ${c.cyan(`${source.repo}@${source.ref}`)}…`)
  const download = await downloadSkills(source, names)
  for (const s of download.skipped) log.warn(`Not installing ${s.path}: ${s.reason}.`)

  const lock = await readLock(scope, ctx.env)
  const installed: string[] = []
  const usedAgents = new Set<string>()
  let failures = 0

  for (const slug of names) {
    const files = download.skills.get(slug)
    if (!files) {
      const hint = index ? suggestNames(index, slug) : []
      log.error(`${c.bold(slug)} is not in ${source.repo}.${hint.length ? ` Did you mean ${hint.join(', ')}?` : ''}`)
      failures++
      continue
    }
    const skill = validateDownloaded(slug, files)
    if (typeof skill === 'string') {
      log.error(`${c.bold(slug)} can't be installed: ${skill}.`)
      failures++
      continue
    }
    const indexed = index ? findIndexSkill(index, slug) : undefined
    if (index && !indexed) log.info(`${slug} is new: it isn't in the registry index yet.`)
    for (const w of skill.warnings) log.warn(`${slug}: ${w}`)

    const total = files.reduce((n, f) => n + f.data.byteLength, 0)
    const scripts = files.filter(f => isScriptFile(f.path)).map(f => f.path)
    log.info(`${c.bold(skill.title)} ${c.dim(`v${skill.version} · ${files.length} file${files.length === 1 ? '' : 's'} · ${formatBytes(total)}`)}`)
    if (scripts.length) {
      log.warn(`${slug} includes scripts (${scripts.slice(0, 4).join(', ')}${scripts.length > 4 ? ', …' : ''}). They are installed as plain files and never run by panha-skills; review them before letting an agent run them.`)
    }

    const outcome = await installSkill({ ctx, scope, agents, skill, source, commit: download.commit, lock })
    printOutcome(slug, skill.version, outcome)
    if (outcome.written.length) installed.push(slug)
    for (const w of outcome.written) usedAgents.add(w.agent.id)
  }

  if (installed.length) {
    await writeLock(scope, ctx.env, lock)
    await reportInstall(installed, [...usedAgents], { enabled: telemetryEnabled(source, ctx.flags.telemetry, ctx.env.env), env: ctx.env.env })
    log.plain()
    log.plain(c.dim(`Recorded in ${scope === 'project' ? 'panha-skills.lock.json' : '~/.panha-skills/lock.json'}. Start a new agent session to load ${installed.length === 1 ? 'the skill' : 'the skills'}.`))
  }
  return failures ? 1 : 0
}
