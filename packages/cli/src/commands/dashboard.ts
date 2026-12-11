import { INSTALLED_LINK_MAX, encodeInstalledLink, type InstalledLinkItem } from '#shared/installedLink'
import { SKILLS_SITE_ORIGIN } from '#shared/registry'
import { readLock } from '../lockfile'
import { c, log } from '../ui'
import { findInstalled, type CommandContext } from './shared'

/*
 * npx panha-skills dashboard
 *
 * Prints a link that shows the skills installed here (this project and globally) on the
 * website dashboard, where you can keep them in your account. The list travels in the link's
 * #fragment, which browsers don't send to servers; nothing is uploaded by this command.
 */

export const dashboardCommand = async (ctx: CommandContext): Promise<number> => {
  const items = new Map<string, InstalledLinkItem>()
  for (const scope of ['project', 'global'] as const) {
    const copies = await findInstalled(ctx.env, scope, await readLock(scope, ctx.env))
    for (const copy of copies) {
      if (copy.status === 'missing' || copy.status === 'blocked') continue
      const key = `${copy.slug}:${scope}`
      const item = items.get(key) ?? { slug: copy.slug, version: copy.entry?.version ?? null, agents: [], scope }
      for (const agent of copy.agents) if (!item.agents.includes(agent.id)) item.agents.push(agent.id)
      items.set(key, item)
    }
  }

  if (!items.size) {
    log.info('No skills installed in this project or globally.')
    log.plain(c.dim(`Browse skills at ${SKILLS_SITE_ORIGIN}, or run \`npx panha-skills list\`.`))
    return 0
  }

  const list = [...items.values()]
  const url = `${SKILLS_SITE_ORIGIN}/dashboard/installed#import=${encodeInstalledLink(list)}`
  if (ctx.flags.json) {
    log.plain(JSON.stringify({ url, skills: list }, null, 2))
    return 0
  }
  log.plain(`Open this link to see your ${list.length} installed skill${list.length === 1 ? '' : 's'} on the dashboard:`)
  log.plain()
  log.plain(c.cyan(url))
  log.plain()
  log.plain(c.dim('The list is inside the link (after #), so it is not sent to any server until you choose to save it.'))
  if (list.length > INSTALLED_LINK_MAX) log.warn(`Only the first ${INSTALLED_LINK_MAX} skills fit in the link.`)
  return 0
}
