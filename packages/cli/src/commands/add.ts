import { dirname } from 'node:path'
import type { AgentDefinition, AgentScope } from '#shared/agents'
import type { RegistryIndex } from '#shared/registry'
import { checkSkillFile } from '#shared/skillFormat'
import { isScriptFile } from '#shared/skillPath'
import { agentSkillsDir } from '../agents'
import { homeLabel, startLive, type Live } from '../live'
import type { LiveRow } from '../live/events'
import { fromLockPath, readLock, toLockPath, writeLock, type Lockfile } from '../lockfile'
import { downloadSkills, type DownloadResult, type RegistrySource, type SkillFile } from '../services/github'
import { folderState, hashFiles, isModified, skillFolder, writeSkillFolder } from '../services/installer'
import { findIndexSkill, loadIndex, suggestNames } from '../services/registry'
import { reportInstall, telemetryEnabled } from '../services/telemetry'
import { CliError, c, confirm, formatBytes, isInteractive, log, multiselect } from '../ui'
import { chooseAgents, chooseScope, sourceAndNames, type CommandContext } from './shared'

/*
 * npx panha-skills add <skill...> [--agent <ids>] [--global] [--yes] [--force] [--live] [--repo owner/name] [--ref branch]
 * npx panha-skills add owner/repo --skill <name>       (the same form as `npx skills add`)
 *
 * Downloads the skills from the GitHub repository (one archive), validates each SKILL.md,
 * and writes each skill into every chosen agent's skills folder. Existing folders are only
 * replaced when they are an unchanged earlier install, or with your permission (--force).
 *
 * With --live, a page in the browser draws each step as it runs (src/live): the plan, the
 * index and archive, the check and write of each skill, and the agents' folders it reached.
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
  /** Called with the folder before asking whether to replace it, and with null once answered. */
  onAsk?: (folder: string | null) => void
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
          opts.onAsk?.(label)
          const ok = await confirm(`${c.bold(label)} already exists and ${why}. Replace it?`, false)
          opts.onAsk?.(null)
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

/* --------------------------------- Live view --------------------------------- */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** A skip reason from installSkill in two or three words, for a row (the node's note has it whole). */
const shortReason = (reason: string) =>
  reason.startsWith('already installed') ? 'already there'
    : reason.includes('local changes') ? 'kept: edited'
      : reason.includes('not installed by panha-skills') ? 'kept: not ours'
        : reason.includes('symbolic link') ? 'link: left alone'
          : reason.includes('in the way') ? 'blocked'
            : 'skipped'
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** The command as typed, for the page's title bar. */
const commandLine = (ctx: CommandContext) => [
  'panha-skills add',
  ...ctx.positionals,
  ...ctx.flags.skill.map(s => `--skill ${s}`),
  ...(ctx.flags.agent.length ? [`--agent ${ctx.flags.agent.join(',')}`] : []),
  ...(ctx.flags.global ? ['--global'] : []),
].join(' ')

/**
 * The graph `add --live` draws, left to right:
 *   source:  Plan (skills, where, agents) · Registry index · GitHub archive
 *   check:   one node per skill (SKILL.md, files, scripts)
 *   install: one node per skill (each folder written or skipped)
 *   output:  one node per agent (the skills its folder got) · Lockfile
 */
const liveGraph = (live: Live, ctx: CommandContext, source: RegistrySource) => {
  const agentRows = new Map<string, LiveRow[]>()
  const plan = (p: { names?: string[]; scope?: AgentScope; agents?: AgentDefinition[]; asking?: string }) => live.node({
    id: 'plan',
    column: 'source',
    icon: 'plan',
    title: 'Plan',
    subtitle: 'skills, folder, agents',
    state: p.asking ? 'waiting' : p.agents ? 'done' : 'running',
    note: p.asking ? `Answer in the terminal: ${p.asking}` : undefined,
    rows: [
      { label: 'Skills', value: p.names?.length ? p.names.join(', ') : 'to choose', state: p.names?.length ? 'done' : 'idle' },
      { label: 'Where', value: p.scope ? (p.scope === 'project' ? homeLabel(ctx.env.cwd, ctx.env.home) : 'every project') : 'to choose', state: p.scope ? 'done' : 'idle' },
      { label: 'Agents', value: p.agents ? p.agents.map(a => a.name).join(', ') : 'to choose', state: p.agents ? 'done' : 'idle' },
    ],
  })

  return {
    plan,

    start() {
      plan({})
      live.node({ id: 'index', column: 'source', icon: 'index', title: 'Registry index', subtitle: `${source.repo}@${source.ref}`, state: 'running', rows: [{ label: 'File', value: 'registry/skills.json' }] })
      live.node({ id: 'archive', column: 'source', icon: 'archive', title: 'GitHub archive', subtitle: 'codeload.github.com', state: 'idle', rows: [{ label: 'Repository', value: source.repo }] })
    },

    index(index: RegistryIndex | null, offline: boolean, error?: string) {
      if (!index) return live.node({ id: 'index', state: error ? 'skipped' : 'failed', note: error ? `Unreachable (${error}): installing straight from the repository.` : undefined })
      live.node({
        id: 'index',
        state: 'done',
        rows: [
          { label: 'Skills', value: String(index.skills.length) },
          { label: 'Copy', value: offline ? 'cached, GitHub unreachable' : 'fresh from GitHub', state: offline ? 'skipped' : 'done' },
        ],
      })
    },

    /** Every node and edge of the run, still idle, once the plan is known. */
    layout(names: string[], scope: AgentScope, agents: AgentDefinition[], hasIndex: boolean) {
      for (const slug of names) {
        live.node({ id: `check:${slug}`, column: 'check', icon: 'check', title: slug, subtitle: 'SKILL.md · files · paths', state: 'idle', rows: [] })
        live.node({ id: `install:${slug}`, column: 'install', icon: 'install', title: slug, subtitle: 'temp folder, then rename', state: 'idle', rows: [] })
      }
      for (const agent of agents) {
        const folder = scope === 'project' ? agent.projectDir : homeLabel(agentSkillsDir(agent, 'global', ctx.env), ctx.env.home)
        live.node({ id: `agent:${agent.id}`, column: 'output', icon: 'agent', title: agent.name, subtitle: folder, state: 'idle', rows: [] })
        agentRows.set(agent.id, [])
      }
      live.node({ id: 'lock', column: 'output', icon: 'lock', title: 'Lockfile', subtitle: scope === 'project' ? 'panha-skills.lock.json' : '~/.panha-skills/lock.json', state: 'idle', rows: [] })
      for (const slug of names) {
        if (hasIndex) live.edge('index', `check:${slug}`, 'idle')
        live.edge('archive', `check:${slug}`, 'idle')
        live.edge(`check:${slug}`, `install:${slug}`, 'idle')
        for (const agent of agents) live.edge(`install:${slug}`, `agent:${agent.id}`, 'idle')
        live.edge(`install:${slug}`, 'lock', 'idle')
      }
    },

    downloading() {
      live.node({ id: 'archive', state: 'running', subtitle: `codeload.github.com · ${source.ref}` })
    },

    downloaded(names: string[], download: DownloadResult | null, error?: string) {
      if (!download) {
        live.node({ id: 'archive', state: 'failed', note: error })
        for (const slug of names) live.edge('archive', `check:${slug}`, 'failed')
        return
      }
      live.node({
        id: 'archive',
        state: 'done',
        rows: [
          { label: 'Commit', value: download.commit ? download.commit.slice(0, 7) : 'unknown' },
          { label: 'Skills found', value: `${download.skills.size} of ${names.length}`, state: download.skills.size === names.length ? 'done' : 'failed' },
          { label: 'Left out', value: download.skipped.length ? plural(download.skipped.length, 'file') : 'nothing', state: download.skipped.length ? 'skipped' : 'done' },
        ],
      })
    },

    checking(slug: string, hasIndex: boolean) {
      if (hasIndex) live.edge('index', `check:${slug}`, 'running')
      live.edge('archive', `check:${slug}`, 'running')
      live.node({ id: `check:${slug}`, state: 'running' })
    },

    /** The check failed: nothing downstream happens for this skill. */
    rejected(slug: string, hasIndex: boolean, why: string) {
      if (hasIndex) live.edge('index', `check:${slug}`, 'done')
      live.edge('archive', `check:${slug}`, 'failed')
      live.node({ id: `check:${slug}`, state: 'failed', note: why })
      live.edge(`check:${slug}`, `install:${slug}`, 'failed')
      live.node({ id: `install:${slug}`, state: 'skipped', note: 'Not written: the check failed.' })
      for (const id of agentRows.keys()) live.edge(`install:${slug}`, `agent:${id}`, 'skipped')
      live.edge(`install:${slug}`, 'lock', 'skipped')
    },

    checked(slug: string, hasIndex: boolean, info: { skill: ValidatedSkill; bytes: number; scripts: number; listed: string | null }) {
      const { skill } = info
      if (hasIndex) live.edge('index', `check:${slug}`, 'done')
      live.edge('archive', `check:${slug}`, 'done')
      live.node({
        id: `check:${slug}`,
        state: 'done',
        subtitle: `v${skill.version} · ${plural(skill.files.length, 'file')}`,
        rows: [
          { label: 'SKILL.md', value: 'valid', state: 'done' },
          { label: 'Size', value: formatBytes(info.bytes), state: 'done' },
          { label: 'Index', value: info.listed ?? (hasIndex ? 'new, not listed yet' : 'not checked'), state: info.listed ? 'done' : 'skipped' },
          { label: 'Warnings', value: skill.warnings.length ? String(skill.warnings.length) : 'none', state: skill.warnings.length ? 'skipped' : 'done' },
          { label: 'Scripts', value: info.scripts ? `${info.scripts}, never run` : 'none', state: info.scripts ? 'skipped' : 'done' },
        ],
      })
      live.edge(`check:${slug}`, `install:${slug}`, 'running')
      live.node({ id: `install:${slug}`, state: 'running' })
    },

    asking(slug: string, folder: string | null) {
      live.node({ id: `install:${slug}`, state: folder ? 'waiting' : 'running', note: folder ? `Answer in the terminal: replace ${folder}?` : undefined })
    },

    installed(slug: string, version: string, scope: AgentScope, outcome: InstallOutcome) {
      // One row per skills folder written to (agents sharing a folder share a row).
      const folderLabel = (dest: string) => (scope === 'project' ? toLockPath(scope, ctx.env, dirname(dest)) : homeLabel(dirname(dest), ctx.env.home))
      const rows = new Map<string, LiveRow>()
      for (const { dest } of outcome.written) rows.set(dest, { label: folderLabel(dest), value: 'written', state: 'done' })
      for (const { dest, reason } of outcome.skipped) rows.set(dest, { label: folderLabel(dest), value: shortReason(reason), state: 'skipped' })
      const wrote = outcome.written.length > 0
      const kept = [...new Set(outcome.skipped.map(s => s.reason))]
      live.edge(`check:${slug}`, `install:${slug}`, 'done')
      live.node({
        id: `install:${slug}`,
        state: wrote ? 'done' : 'skipped',
        note: kept.length ? `Kept as it is: ${kept.join('; ')}.` : undefined,
        rows: [...rows.values()],
      })

      const touch = (agent: AgentDefinition, row: LiveRow) => {
        const list = agentRows.get(agent.id) ?? []
        list.push(row)
        agentRows.set(agent.id, list)
        const state = list.some(r => r.state === 'done') ? 'done' : list.some(r => r.state === 'failed') ? 'failed' : 'skipped'
        live.node({ id: `agent:${agent.id}`, state, rows: [...list] })
      }
      for (const { agent } of outcome.written) {
        live.edge(`install:${slug}`, `agent:${agent.id}`, 'done')
        touch(agent, { label: slug, value: `v${version}`, state: 'done' })
      }
      for (const { agent, reason } of outcome.skipped) {
        live.edge(`install:${slug}`, `agent:${agent.id}`, 'skipped')
        touch(agent, { label: slug, value: shortReason(reason), state: 'skipped' })
      }
      live.edge(`install:${slug}`, 'lock', wrote ? 'running' : 'skipped')
    },

    writeFailed(slug: string, error: string) {
      live.edge(`check:${slug}`, `install:${slug}`, 'failed')
      live.node({ id: `install:${slug}`, state: 'failed', note: error })
      for (const id of agentRows.keys()) live.edge(`install:${slug}`, `agent:${id}`, 'failed')
      live.edge(`install:${slug}`, 'lock', 'skipped')
    },

    locked(installed: { slug: string; version: string }[]) {
      if (!installed.length) return live.node({ id: 'lock', state: 'skipped', note: 'Nothing new to record.' })
      live.node({ id: 'lock', state: 'done', rows: installed.map(i => ({ label: i.slug, value: `v${i.version}`, state: 'done' as const })) })
      for (const i of installed) live.edge(`install:${i.slug}`, 'lock', 'done')
    },
  }
}

/* ---------------------------------- Command ---------------------------------- */

export const addCommand = async (ctx: CommandContext): Promise<number> => {
  const live = await startLive({ enabled: ctx.flags.live, command: commandLine(ctx), env: ctx.env })
  try {
    const { code, summary } = await runAdd(ctx, live)
    await live.end(code, summary)
    return code
  } catch (e) {
    await live.end(e instanceof CliError ? e.exitCode : 1, errorText(e), true)
    throw e
  }
}

const runAdd = async (ctx: CommandContext, live: Live): Promise<{ code: number; summary: string }> => {
  const { source, names: named } = sourceAndNames(ctx)
  let names = named
  const graph = liveGraph(live, ctx, source)
  graph.start()

  let index = null
  try {
    const loaded = await loadIndex(source, ctx.env.home)
    index = loaded.index
    graph.index(index, loaded.offline)
  } catch (e) {
    // The archive is the source of truth; the index only helps with names and prompts.
    if (!names.length) {
      graph.index(null, false)
      throw e
    }
    log.warn(`Could not read the skills index (${errorText(e)}). Installing straight from the repository.`)
    graph.index(null, false, errorText(e))
  }

  if (!names.length) {
    if (!index || !isInteractive()) {
      throw new CliError('Name the skills to add.', 2, 'Example: npx panha-skills add flutter-development   (see `npx panha-skills list`)')
    }
    graph.plan({ asking: 'which skills?' })
    names = await multiselect('Which skills do you want to add?', index.skills.map(s => ({
      value: s.name,
      label: `${s.name} ${c.dim(`v${s.version}`)}`,
      hint: s.category ?? '',
    })))
  }

  const prompts = isInteractive() && !ctx.flags.yes
  graph.plan({ names, asking: prompts && !ctx.flags.global ? 'this project or every project?' : undefined })
  const scope = await chooseScope(ctx)
  graph.plan({ names, scope, asking: prompts && !ctx.flags.agent.length ? 'which agents?' : undefined })
  const agents = await chooseAgents(ctx, scope)
  graph.plan({ names, scope, agents })
  graph.layout(names, scope, agents, !!index)

  log.step(`Downloading ${names.join(', ')} from ${c.cyan(`${source.repo}@${source.ref}`)}…`)
  graph.downloading()
  let download: DownloadResult
  try {
    download = await downloadSkills(source, names)
  } catch (e) {
    graph.downloaded(names, null, errorText(e))
    throw e
  }
  graph.downloaded(names, download)
  for (const s of download.skipped) log.warn(`Not installing ${s.path}: ${s.reason}.`)

  const lock = await readLock(scope, ctx.env)
  const installed: { slug: string; version: string }[] = []
  const usedAgents = new Set<string>()
  let failures = 0

  for (const slug of names) {
    graph.checking(slug, !!index)
    const files = download.skills.get(slug)
    if (!files) {
      const hint = index ? suggestNames(index, slug) : []
      log.error(`${c.bold(slug)} is not in ${source.repo}.${hint.length ? ` Did you mean ${hint.join(', ')}?` : ''}`)
      graph.rejected(slug, !!index, `Not in ${source.repo}.${hint.length ? ` Did you mean ${hint.join(', ')}?` : ''}`)
      failures++
      continue
    }
    const skill = validateDownloaded(slug, files)
    if (typeof skill === 'string') {
      log.error(`${c.bold(slug)} can't be installed: ${skill}.`)
      graph.rejected(slug, !!index, `Can't be installed: ${skill}.`)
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
    graph.checked(slug, !!index, { skill, bytes: total, scripts: scripts.length, listed: indexed ? `listed, v${indexed.version}` : null })

    let outcome: InstallOutcome
    try {
      outcome = await installSkill({ ctx, scope, agents, skill, source, commit: download.commit, lock, onAsk: folder => graph.asking(slug, folder) })
    } catch (e) {
      graph.writeFailed(slug, errorText(e))
      throw e
    }
    printOutcome(slug, skill.version, outcome)
    graph.installed(slug, skill.version, scope, outcome)
    if (outcome.written.length) installed.push({ slug, version: skill.version })
    for (const w of outcome.written) usedAgents.add(w.agent.id)
  }

  if (installed.length) {
    await writeLock(scope, ctx.env, lock)
    graph.locked(installed)
    await reportInstall(installed.map(i => i.slug), [...usedAgents], { enabled: telemetryEnabled(source, ctx.flags.telemetry, ctx.env.env), env: ctx.env.env })
    log.plain()
    log.plain(c.dim(`Recorded in ${scope === 'project' ? 'panha-skills.lock.json' : '~/.panha-skills/lock.json'}. Start a new agent session to load ${installed.length === 1 ? 'the skill' : 'the skills'}.`))
  } else {
    graph.locked([])
  }

  const agentNames = agents.filter(a => usedAgents.has(a.id)).map(a => a.name)
  const summary = [
    installed.length
      ? `Installed ${installed.map(i => i.slug).join(', ')} for ${agentNames.join(', ')}. Start a new agent session to load ${installed.length === 1 ? 'it' : 'them'}.`
      : failures ? '' : 'Nothing changed: everything was already installed or kept as it is.',
    failures ? `${plural(failures, 'skill')} could not be installed: see the red boxes.` : '',
  ].filter(Boolean).join(' ')
  return { code: failures ? 1 : 0, summary }
}
