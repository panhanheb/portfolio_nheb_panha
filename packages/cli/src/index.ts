import { AGENT_IDS } from '#shared/agents'
import { DEFAULT_SKILLS_BRANCH, DEFAULT_SKILLS_REPO, SKILLS_SITE_ORIGIN } from '#shared/registry'
import { currentEnv, type Env } from './agents'
import { parseArgs } from './args'
import { addCommand } from './commands/add'
import { agentsCommand } from './commands/agents'
import { dashboardCommand } from './commands/dashboard'
import { infoCommand } from './commands/info'
import { listCommand } from './commands/list'
import { removeCommand } from './commands/remove'
import { searchCommand } from './commands/search'
import type { CommandContext } from './commands/shared'
import { updateCommand } from './commands/update'
import { CliError, c, log } from './ui'
import { VERSION } from './version'

/*
 * panha-skills: install Agent Skills from the Nheb Panha Skills registry.
 * `main` parses argv, runs one command and returns the exit code:
 *   0 ok · 1 failed · 2 bad usage · 130 cancelled
 */

type Command = (ctx: CommandContext) => Promise<number>

interface CommandInfo {
  run: Command
  usage: string
  summary: string
  aliases?: string[]
}

const COMMANDS: Record<string, CommandInfo> = {
  search: { run: searchCommand, usage: 'search <words>', summary: 'Find skills by name, tag, category or description', aliases: ['find', 's'] },
  list: { run: listCommand, usage: 'list [--installed]', summary: 'Every skill in the registry, or the ones installed here', aliases: ['ls'] },
  info: { run: infoCommand, usage: 'info <skill>', summary: 'Details, files, install commands and changelog of a skill', aliases: ['show'] },
  add: { run: addCommand, usage: 'add <skill...>', summary: 'Install skills for your AI coding agents', aliases: ['install', 'i'] },
  update: { run: updateCommand, usage: 'update [skill...]', summary: 'Update installed skills to their latest version', aliases: ['upgrade', 'up'] },
  remove: { run: removeCommand, usage: 'remove <skill...>', summary: 'Remove installed skills', aliases: ['rm', 'uninstall'] },
  agents: { run: agentsCommand, usage: 'agents', summary: 'Supported agents, their skills folders, and which are detected' },
  dashboard: { run: dashboardCommand, usage: 'dashboard', summary: 'A link to see your installed skills on the website' },
}

const findCommand = (name: string) =>
  Object.entries(COMMANDS).find(([key, info]) => key === name || info.aliases?.includes(name))

const OPTIONS: [string, string][] = [
  ['-a, --agent <ids>', `Agents to install for: ${AGENT_IDS.join(', ')}, or all`],
  ['-s, --skill <name>', 'A skill to add (same as naming it)'],
  ['-g, --global', 'Your home folder (every project) instead of this project'],
  ['-y, --yes', "Don't ask: use the detected agents and the defaults"],
  ['-f, --force', 'Replace or delete skill folders even when they have local changes'],
  ['    --repo <owner/name>', `Another skills repository (default ${DEFAULT_SKILLS_REPO})`],
  ['    --ref <branch|tag>', `Branch, tag or commit (default ${DEFAULT_SKILLS_BRANCH})`],
  ['    --live', 'With add: watch the install step by step in your browser (runs on this computer only)'],
  ['    --installed', 'With list: the skills installed here'],
  ['    --json', 'Machine-readable output'],
  ['    --no-telemetry', "Don't send the anonymous install count"],
  ['-h, --help', 'Help (also: panha-skills <command> --help)'],
  ['-v, --version', 'The version'],
]

const pad = (rows: [string, string][]) => {
  const width = Math.max(...rows.map(([a]) => a.length)) + 2
  return rows.map(([a, b]) => `  ${a.padEnd(width)}${c.dim(b)}`).join('\n')
}

const help = () => `${c.bold('panha-skills')} ${c.dim(`v${VERSION}`)}: Agent Skills for Claude Code, Codex, Cursor, OpenCode, Copilot and Gemini CLI

${c.cyan('Usage')}
  npx panha-skills <command> [options]

${c.cyan('Commands')}
${pad(Object.values(COMMANDS).map(info => [info.usage, info.summary]))}

${c.cyan('Options')}
${pad(OPTIONS)}

${c.cyan('Examples')}
  npx panha-skills search flutter
  npx panha-skills add flutter-development
  npx panha-skills add nuxt-development --live
  npx panha-skills add nuxt-development image-processing --agent claude-code,cursor --yes
  npx panha-skills add ${DEFAULT_SKILLS_REPO} --skill cpp-ai-development --global
  npx panha-skills update
  npx panha-skills remove flutter-development

Skills are copied as plain files and never run by panha-skills.
Docs: ${SKILLS_SITE_ORIGIN}/docs`

const commandHelp = (name: string, info: CommandInfo) => `${c.bold(`npx panha-skills ${info.usage}`)}
  ${info.summary}${info.aliases?.length ? c.dim(`  (also: ${info.aliases.join(', ')})`) : ''}

${c.cyan('Options')}
${pad(OPTIONS)}

Docs: ${SKILLS_SITE_ORIGIN}/docs#cli-${name}`

const printError = (error: unknown) => {
  if (error instanceof CliError) {
    log.error(error.message)
    if (error.hint) console.error(c.dim(`  ${error.hint}`))
    return error.exitCode
  }
  const message = error instanceof Error ? error.message : String(error)
  log.error(`Unexpected error: ${message}`)
  if (process.env.PANHA_SKILLS_DEBUG && error instanceof Error && error.stack) console.error(c.dim(error.stack))
  else console.error(c.dim('  Run again with PANHA_SKILLS_DEBUG=1 for details, and report it at https://github.com/panhanheb/myskill/issues'))
  return 1
}

/** Run the CLI. `env` (working folder, home folder, environment variables) is injectable for tests. */
export const main = async (argv: string[], env: Env = currentEnv()): Promise<number> => {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 18) {
    console.error(`panha-skills needs Node.js 18 or newer (this is ${process.versions.node}).`)
    return 1
  }

  try {
    const { command, positionals, flags } = parseArgs(argv)
    if (flags.version && !command) {
      log.plain(VERSION)
      return 0
    }
    if (!command || command === 'help') {
      const topic = command === 'help' ? positionals[0] : undefined
      const found = topic ? findCommand(topic) : undefined
      log.plain(found ? commandHelp(found[0], found[1]) : help())
      return command || flags.help ? 0 : 2
    }
    const found = findCommand(command)
    if (!found) {
      const close = Object.keys(COMMANDS).find(k => k.startsWith(command.slice(0, 2)))
      throw new CliError(`Unknown command "${command}".`, 2, close ? `Did you mean \`npx panha-skills ${close}\`? Run --help for all commands.` : 'Run `npx panha-skills --help` for the commands.')
    }
    if (flags.help) {
      log.plain(commandHelp(found[0], found[1]))
      return 0
    }
    return await found[1].run({ positionals, flags, env })
  } catch (error) {
    return printError(error)
  }
}
