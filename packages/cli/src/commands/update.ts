import { findAgent, type AgentDefinition, type AgentScope } from '#shared/agents'
import type { RegistryIndex } from '#shared/registry'
import { isNewer } from '#shared/semver'
import { readLock, writeLock } from '../lockfile'
import { downloadSkills, resolveSource, type RegistrySource } from '../services/github'
import { findIndexSkill, loadIndex } from '../services/registry'
import { CliError, c, confirm, isInteractive, log } from '../ui'
import { installSkill, printOutcome, validateDownloaded } from './add'
import { skillNames, type CommandContext } from './shared'

/*
 * npx panha-skills update [skill...] [--global] [--yes] [--force]
 *
 * Updates skills installed with panha-skills (they're in the lockfile) to the latest version
 * in the repository they came from. A skill counts as outdated when the registry has a newer
 * version, or the same version with different files. Folders whose files you changed since
 * the install are only replaced after you confirm (or with --force).
 */

interface Plan {
  slug: string
  from: string
  to: string | null
  reason: string
}

const sameFiles = (a: Record<string, string>, b: Record<string, string>) => {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every(k => a[k] === b[k])
}

export const updateCommand = async (ctx: CommandContext): Promise<number> => {
  const names = skillNames(ctx)
  const scope: AgentScope = ctx.flags.global ? 'global' : 'project'
  const where = scope === 'project' ? 'in this project' : 'globally'
  const lock = await readLock(scope, ctx.env)

  for (const name of names) {
    if (!lock.skills[name]) {
      throw new CliError(`${name} isn't installed ${where} with panha-skills.`, 1,
        `Add it with \`npx panha-skills add ${name}${scope === 'global' ? ' --global' : ''}\`, or see \`npx panha-skills list --installed\`.`)
    }
  }
  const slugs = names.length ? names : Object.keys(lock.skills).sort()
  if (!slugs.length) {
    log.info(`No skills installed ${where} with panha-skills.`)
    if (scope === 'project') log.plain(c.dim('Global skills: npx panha-skills update --global'))
    return 0
  }

  // One index and one archive per repository the skills came from.
  const groups = new Map<string, { source: RegistrySource; slugs: string[] }>()
  for (const slug of slugs) {
    const entry = lock.skills[slug]!
    const source = resolveSource({ repo: entry.repo, ref: entry.ref }, {})
    const key = `${source.repo}@${source.ref}`
    const group = groups.get(key) ?? { source, slugs: [] }
    group.slugs.push(slug)
    groups.set(key, group)
  }

  log.step(`Checking ${slugs.length} skill${slugs.length === 1 ? '' : 's'} installed ${where}…`)
  const plans = new Map<string, Plan[]>()
  for (const [key, { source, slugs: groupSlugs }] of groups) {
    let index: RegistryIndex | null = null
    try {
      const loaded = await loadIndex(source, ctx.env.home)
      if (!loaded.offline) index = loaded.index
    } catch (e) {
      log.warn(`Could not read the index of ${key} (${e instanceof Error ? e.message : e}); comparing files instead.`)
    }
    const list: Plan[] = []
    for (const slug of groupSlugs) {
      const entry = lock.skills[slug]!
      const latest = index ? findIndexSkill(index, slug) : undefined
      if (ctx.flags.force) {
        list.push({ slug, from: entry.version, to: latest?.version ?? null, reason: 'reinstall (--force)' })
      } else if (!index || !latest) {
        // No index, or the skill isn't in it (yet): the archive decides.
        list.push({ slug, from: entry.version, to: null, reason: index ? 'not in the index, checking the repository' : 'checking the repository' })
      } else if (isNewer(latest.version, entry.version)) {
        list.push({ slug, from: entry.version, to: latest.version, reason: 'new version' })
      } else if (!sameFiles(Object.fromEntries(latest.files.map(f => [f.path, f.sha256])), entry.files)) {
        list.push({ slug, from: entry.version, to: latest.version, reason: 'files changed upstream' })
      }
    }
    if (list.length) plans.set(key, list)
  }

  const all = [...plans.values()].flat()
  if (!all.length) {
    log.success(`All ${slugs.length} skill${slugs.length === 1 ? ' is' : 's are'} up to date.`)
    return 0
  }

  for (const p of all) log.plain(`  ${c.bold(p.slug)} ${c.dim(`v${p.from}`)}${p.to ? ` → ${c.green(`v${p.to}`)}` : ''} ${c.dim(`(${p.reason})`)}`)
  if (isInteractive() && !ctx.flags.yes && !(await confirm(`Update ${all.length === 1 ? 'it' : `these ${all.length}`}?`, true))) {
    log.info('Nothing changed.')
    return 0
  }

  let failures = 0
  let changed = false
  for (const [key, list] of plans) {
    const { source } = groups.get(key)!
    const download = await downloadSkills(source, list.map(p => p.slug))
    for (const s of download.skipped) log.warn(`Not installing ${s.path}: ${s.reason}.`)

    for (const plan of list) {
      const entry = lock.skills[plan.slug]!
      const files = download.skills.get(plan.slug)
      if (!files) {
        log.warn(`${plan.slug} is no longer in ${source.repo}; your installed copy was left as it is (remove it with \`npx panha-skills remove ${plan.slug}\`).`)
        continue
      }
      const skill = validateDownloaded(plan.slug, files)
      if (typeof skill === 'string') {
        log.error(`${plan.slug} was not updated, the new version can't be installed: ${skill}.`)
        failures++
        continue
      }
      for (const w of skill.warnings) log.warn(`${plan.slug}: ${w}`)
      const agents = Object.keys(entry.agents).map(findAgent).filter((a): a is AgentDefinition => !!a)
      const outcome = await installSkill({ ctx, scope, agents, skill, source, commit: download.commit, lock })
      if (outcome.written.length) {
        changed = true
        log.success(`${c.bold(plan.slug)} v${plan.from} → v${skill.version}`)
      }
      printOutcome(plan.slug, skill.version, { written: [], skipped: outcome.skipped })
    }
  }

  if (changed) await writeLock(scope, ctx.env, lock)
  return failures ? 1 : 0
}
