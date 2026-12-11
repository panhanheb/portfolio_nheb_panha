import type { AgentScope } from '#shared/agents'
import type { RegistryIndex } from '#shared/registry'
import { isNewer } from '#shared/semver'
import { readLock } from '../lockfile'
import { resolveSource } from '../services/github'
import { findIndexSkill, loadIndex } from '../services/registry'
import { c, log, table } from '../ui'
import { STATUS_LABEL, catalogJson, findInstalled, lockedVersions, printCatalog, sourceAndNames, type CommandContext, type InstalledCopy } from './shared'

/*
 * npx panha-skills list [owner/repo] [--json]
 *   Every skill in the registry, by category, marking the ones you have installed.
 *
 * npx panha-skills list --installed [--global] [--json]
 *   The skills in this project's agent folders (and your home folder's; --global for only
 *   those): version, agents, whether files changed since install, and available updates.
 */

export const listCommand = async (ctx: CommandContext): Promise<number> => {
  return ctx.flags.installed ? listInstalled(ctx) : listCatalog(ctx)
}

const listCatalog = async (ctx: CommandContext): Promise<number> => {
  const { source } = sourceAndNames(ctx)
  const { index, offline } = await loadIndex(source, ctx.env.home)
  const installed = await lockedVersions(ctx.env)
  const skills = [...index.skills].sort((a, b) =>
    (a.category ?? '~').localeCompare(b.category ?? '~') || Number(!!b.featured) - Number(!!a.featured) || a.name.localeCompare(b.name))

  if (ctx.flags.json) {
    log.plain(JSON.stringify(skills.map(s => catalogJson(source, s, installed.get(s.name))), null, 2))
    return 0
  }

  log.plain(`${c.bold(`${skills.length} skills`)} ${c.dim(`in ${source.repo}@${source.ref}${offline ? ' (cached)' : ''}`)}`)
  const categories = [...new Set(skills.map(s => s.category ?? 'Other'))]
  for (const category of categories) {
    log.plain()
    log.plain(c.cyan(category))
    printCatalog(skills.filter(s => (s.category ?? 'Other') === category), installed)
  }
  log.plain()
  log.plain(c.dim('Install: npx panha-skills add <name>    Details: npx panha-skills info <name>    ★ featured'))
  return 0
}

const listInstalled = async (ctx: CommandContext): Promise<number> => {
  const scopes: AgentScope[] = ctx.flags.global ? ['global'] : ['project', 'global']
  const copies: InstalledCopy[] = []
  for (const scope of scopes) copies.push(...(await findInstalled(ctx.env, scope, await readLock(scope, ctx.env))))

  // Latest versions, best effort: one index per repository the skills came from.
  const indexes = new Map<string, RegistryIndex | null>()
  for (const copy of copies) {
    if (!copy.entry) continue
    const key = `${copy.entry.repo}@${copy.entry.ref}`
    if (indexes.has(key) || indexes.size >= 5) continue
    const index = await loadIndex(resolveSource({ repo: copy.entry.repo, ref: copy.entry.ref }, {}), ctx.env.home)
      .then(r => r.index)
      .catch(() => null)
    indexes.set(key, index)
  }
  const latest = (copy: InstalledCopy) => {
    if (!copy.entry) return null
    const index = indexes.get(`${copy.entry.repo}@${copy.entry.ref}`)
    const skill = index ? findIndexSkill(index, copy.slug) : undefined
    return skill && isNewer(skill.version, copy.entry.version) ? skill.version : null
  }

  if (ctx.flags.json) {
    log.plain(JSON.stringify(copies.map(copy => ({
      name: copy.slug,
      scope: copy.scope,
      version: copy.entry?.version ?? null,
      latest: latest(copy),
      status: copy.status,
      agents: copy.agents.map(a => a.id),
      folder: copy.folder,
      repository: copy.entry?.repo ?? null,
      commit: copy.entry?.commit ?? null,
      installedAt: copy.entry?.installedAt ?? null,
    })), null, 2))
    return 0
  }

  if (!copies.length) {
    log.info(ctx.flags.global ? 'No skills in your global agent folders.' : 'No skills installed in this project or your home folder.')
    log.plain(c.dim('Find some with `npx panha-skills list`, then `npx panha-skills add <name>`.'))
    return 0
  }

  const updates: Record<AgentScope, number> = { project: 0, global: 0 }
  for (const scope of scopes) {
    const here = copies.filter(copy => copy.scope === scope)
    if (!here.length) continue
    log.plain()
    log.plain(c.cyan(scope === 'project' ? `This project (${ctx.env.cwd})` : 'Global (your home folder)'))
    log.plain(table(here.map(copy => {
      const newer = latest(copy)
      if (newer) updates[scope]++
      return [
        c.bold(copy.slug),
        copy.entry ? c.dim(`v${copy.entry.version}`) : c.dim('-'),
        copy.agents.map(a => a.name).join(', '),
        STATUS_LABEL[copy.status](copy.status === 'ok' ? 'up to date' : copy.status === 'untracked' ? 'not installed by panha-skills' : copy.status),
        newer ? c.yellow(`update: v${newer}`) : '',
      ]
    })))
  }
  log.plain()
  for (const scope of scopes) {
    const n = updates[scope]
    if (n) log.plain(c.yellow(`${n} update${n === 1 ? '' : 's'} available ${scope === 'project' ? 'in this project' : 'globally'}: npx panha-skills update${scope === 'global' ? ' --global' : ''}`))
  }
  if (copies.some(copy => copy.status === 'modified')) log.plain(c.dim('"modified": files changed since install; update and remove ask before touching them.'))
  return 0
}
