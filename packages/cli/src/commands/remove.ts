import type { AgentScope } from '#shared/agents'
import { parseAgentFlag } from '../agents'
import { readLock, writeLock } from '../lockfile'
import { removeSkillFolder } from '../services/installer'
import { CliError, c, confirm, isInteractive, log, multiselect } from '../ui'
import { STATUS_LABEL, findInstalled, skillNames, type CommandContext, type InstalledCopy } from './shared'

/*
 * npx panha-skills remove <skill...> [--agent <ids>] [--global] [--yes] [--force]
 *
 * Deletes skill folders from the agents' skills folders (this project's, or your home
 * folder's with --global) and updates the lockfile. Only real folders that contain a SKILL.md
 * are deleted, and only at the location each agent reads: a lockfile can't point it elsewhere.
 * Folders with local changes, or that panha-skills didn't install, need your confirmation
 * (or --force). Links and files in the way are never deleted.
 */

export const removeCommand = async (ctx: CommandContext): Promise<number> => {
  let names = skillNames(ctx)
  const scope: AgentScope = ctx.flags.global ? 'global' : 'project'
  const where = scope === 'project' ? 'in this project' : 'globally'
  const lock = await readLock(scope, ctx.env)
  const onlyAgents = ctx.flags.agent.length ? parseAgentFlag(ctx.flags.agent) : null
  const copies = (await findInstalled(ctx.env, scope, lock))
    .filter(copy => !onlyAgents || copy.agents.some(a => onlyAgents.includes(a)))

  if (!names.length) {
    const installed = [...new Set(copies.map(copy => copy.slug))]
    if (!installed.length) {
      log.info(`No skills installed ${where}.`)
      return 0
    }
    if (!isInteractive()) throw new CliError('Name the skills to remove.', 2, 'Example: npx panha-skills remove flutter-development')
    names = await multiselect('Which skills do you want to remove?', installed.map(slug => ({ value: slug, label: slug })))
  }

  const targets: InstalledCopy[] = []
  let failures = 0
  for (const name of names) {
    const found = copies.filter(copy => copy.slug === name)
    if (!found.length) {
      log.error(`${c.bold(name)} isn't installed ${where}${onlyAgents ? ` for ${onlyAgents.map(a => a.name).join(', ')}` : ''}.`)
      failures++
    }
    targets.push(...found)
  }
  if (!targets.length) return 1

  log.plain()
  for (const t of targets) {
    log.plain(`  ${c.bold(t.slug)} ${c.dim(t.folder)}  ${t.agents.map(a => a.name).join(', ')}  ${STATUS_LABEL[t.status](t.status)}`)
  }
  log.plain()
  const deletable = targets.filter(t => t.status !== 'missing' && t.status !== 'blocked')
  if (deletable.length && !ctx.flags.yes) {
    if (!isInteractive()) throw new CliError('Removing deletes folders; confirm with --yes.', 2)
    if (!(await confirm(`Delete ${deletable.length === 1 ? 'this folder' : `these ${deletable.length} folders`}?`, false))) {
      log.info('Nothing removed.')
      return 0
    }
  }

  let lockChanged = false
  const forget = (copy: InstalledCopy) => {
    const entry = lock.skills[copy.slug]
    if (!entry) return
    for (const agent of copy.agents) delete entry.agents[agent.id]
    if (!Object.keys(entry.agents).length) delete lock.skills[copy.slug]
    lockChanged = true
  }

  for (const t of targets) {
    if (t.status === 'missing') {
      forget(t)
      log.info(`${t.slug}: the folder was already gone; removed from the lockfile.`)
      continue
    }
    if (t.status === 'blocked') {
      log.warn(`${t.slug}: ${t.folder} is a link or a file, not a skill folder. Left alone.`)
      failures++
      continue
    }
    if ((t.status === 'modified' || t.status === 'untracked') && !ctx.flags.force) {
      const why = t.status === 'modified' ? 'has files you changed since the install' : "wasn't installed by panha-skills"
      const ok = isInteractive() && (await confirm(`${t.folder} ${why}. Delete it anyway?`, false))
      if (!ok) {
        log.warn(`${t.slug}: kept ${t.folder} (it ${why}; use --force to delete it).`)
        continue
      }
    }
    try {
      await removeSkillFolder(t.dir, t.folder)
      forget(t)
      log.success(`Removed ${c.bold(t.slug)} ${c.dim(t.folder)}`)
    } catch (e) {
      if (!(e instanceof CliError)) throw e
      log.error(e.message)
      failures++
    }
  }

  if (lockChanged) await writeLock(scope, ctx.env, lock)
  return failures ? 1 : 0
}
