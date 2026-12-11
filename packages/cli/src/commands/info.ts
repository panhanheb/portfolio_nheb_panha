import { parseChangelog, skillsCliCommand, skillTreeUrl, type ChangelogEntry } from '#shared/registry'
import { isNewer } from '#shared/semver'
import { fetchRawText } from '../services/github'
import { findIndexSkill, loadIndex, suggestNames } from '../services/registry'
import { CliError, c, formatBytes, log, table } from '../ui'
import { catalogJson, lockedVersions, skillPageUrl, sourceAndNames, type CommandContext } from './shared'

/*
 * npx panha-skills info <skill> [--json] [--repo owner/name]
 *
 * Everything about one skill: description, metadata, files, where it is installed, the
 * install commands and the latest changelog entries (read from its CHANGELOG.md).
 */

const wrap = (text: string, width: number, indent = '') => {
  const out: string[] = []
  let line = ''
  for (const word of text.replace(/\s+/g, ' ').trim().split(' ')) {
    if (line && line.length + word.length + 1 > width) { out.push(indent + line); line = word } else line = line ? `${line} ${word}` : word
  }
  if (line) out.push(indent + line)
  return out.join('\n')
}

export const infoCommand = async (ctx: CommandContext): Promise<number> => {
  const { source, names } = sourceAndNames(ctx)
  if (names.length !== 1) throw new CliError('Name one skill.', 2, 'Example: npx panha-skills info flutter-development')
  const slug = names[0]!

  const { index, offline } = await loadIndex(source, ctx.env.home)
  const skill = findIndexSkill(index, slug)
  if (!skill) {
    const hint = suggestNames(index, slug)
    throw new CliError(`No skill named ${slug} in ${source.repo}.`, 1, hint.length ? `Did you mean ${hint.join(', ')}?` : 'Search with `npx panha-skills search <words>`.')
  }

  let changelog: ChangelogEntry[] = []
  if (!offline && skill.files.some(f => f.path === 'CHANGELOG.md')) {
    changelog = await fetchRawText(source, `${skill.path}/CHANGELOG.md`).then(t => (t ? parseChangelog(t) : []), () => [])
  }
  const installed = (await lockedVersions(ctx.env)).get(slug) ?? []

  if (ctx.flags.json) {
    log.plain(JSON.stringify({
      ...catalogJson(source, skill, installed),
      files: skill.files,
      source: skillTreeUrl(source.repo, source.ref, slug),
      changelog: changelog.slice(0, 10),
    }, null, 2))
    return 0
  }

  const width = Math.max(60, Math.min(process.stdout.columns || 100, 100))
  const size = skill.files.reduce((n, f) => n + f.size, 0)
  const page = skillPageUrl(source, slug)

  log.plain()
  log.plain(`${c.bold(skill.title)}  ${c.dim(`v${skill.version}`)}${skill.featured ? c.yellow('  ★ featured') : ''}`)
  log.plain(wrap(skill.description, width - 2, '  '))
  log.plain()
  const rows: string[][] = [['Name', skill.name]]
  if (skill.category) rows.push(['Category', skill.category])
  if (skill.tags.length) rows.push(['Tags', skill.tags.join(', ')])
  if (skill.author) rows.push(['Author', skill.author])
  if (skill.license) rows.push(['License', skill.license])
  if (skill.updatedAt) rows.push(['Updated', skill.updatedAt.slice(0, 10)])
  rows.push(['Files', `${skill.files.length} (${formatBytes(size)})`])
  rows.push(['Source', skillTreeUrl(source.repo, source.ref, slug)])
  if (page) rows.push(['Page', page])
  log.plain(table(rows.map(([k, v]) => [`  ${c.dim(k!)}`, v!])))

  log.plain()
  log.plain(c.cyan('Files'))
  for (const f of skill.files) log.plain(`  ${f.path} ${c.dim(formatBytes(f.size))}`)

  log.plain()
  log.plain(c.cyan('Installed'))
  if (!installed.length) log.plain(c.dim('  Not installed (by panha-skills) in this project or globally.'))
  for (const i of installed) {
    const update = isNewer(skill.version, i.version) ? c.yellow(`  update to v${skill.version}: npx panha-skills update ${slug}${i.scope === 'global' ? ' --global' : ''}`) : c.green('  up to date')
    log.plain(`  ${i.scope === 'project' ? 'This project' : 'Global'} v${i.version}${update}`)
  }

  log.plain()
  log.plain(c.cyan('Install'))
  log.plain(`  npx panha-skills add ${source.official ? slug : `${source.repo} --skill ${slug}`}`)
  log.plain(`  ${skillsCliCommand(source.repo, slug)}   ${c.dim('(-a: your agent; without it, skills reuses the agents you picked last time)')}`)

  if (changelog.length) {
    log.plain()
    log.plain(c.cyan('Changelog'))
    for (const entry of changelog.slice(0, 3)) {
      log.plain(`  ${c.bold(entry.version)}${entry.date ? c.dim(` · ${entry.date}`) : ''}`)
      const body = entry.body.split('\n').filter(l => l.trim())
      for (const line of body.slice(0, 6)) log.plain(`    ${line.trim()}`)
      if (body.length > 6) log.plain(c.dim(`    … ${body.length - 6} more line${body.length - 6 === 1 ? '' : 's'}`))
    }
  }
  log.plain()
  return 0
}
