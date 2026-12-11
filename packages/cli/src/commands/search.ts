import { SKILLS_SITE_ORIGIN } from '#shared/registry'
import { resolveSource } from '../services/github'
import { loadIndex, searchIndex } from '../services/registry'
import { CliError, c, log } from '../ui'
import { catalogJson, lockedVersions, printCatalog, type CommandContext } from './shared'

/*
 * npx panha-skills search <query> [--json] [--repo owner/name]
 *
 * Every word must match the skill's name, title, tags, category or description; the best
 * matches (name and title) come first.
 */

export const searchCommand = async (ctx: CommandContext): Promise<number> => {
  const query = ctx.positionals.join(' ').trim()
  if (!query) throw new CliError('What should I search for?', 2, 'Example: npx panha-skills search flutter')
  if (query.length > 200) throw new CliError('That search is too long.', 2)

  const source = resolveSource(ctx.flags, ctx.env.env)
  const { index } = await loadIndex(source, ctx.env.home)
  const results = searchIndex(index, query)
  const installed = await lockedVersions(ctx.env)

  if (ctx.flags.json) {
    log.plain(JSON.stringify(results.map(s => catalogJson(source, s, installed.get(s.name))), null, 2))
    return 0
  }
  if (!results.length) {
    log.info(`No skills match "${query}".`)
    log.plain(c.dim(`See them all with \`npx panha-skills list\`${source.official ? ` or at ${SKILLS_SITE_ORIGIN}` : ''}.`))
    return 0
  }

  log.plain(c.dim(`${results.length} skill${results.length === 1 ? '' : 's'} matching "${query}" in ${source.repo}`))
  log.plain()
  printCatalog(results, installed)
  log.plain()
  log.plain(c.dim(`Install one: npx panha-skills add ${results[0]!.name}    Details: npx panha-skills info ${results[0]!.name}`))
  return 0
}
