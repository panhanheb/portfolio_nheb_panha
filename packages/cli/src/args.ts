import { CliError } from './ui'

/*
 * A small argument parser: `panha-skills <command> [names...] [--flags]`.
 * Supports --flag, --flag=value, --flag value (for value flags), short aliases (-g, -y),
 * grouped short flags (-gy), repeated / comma-separated values (--agent a,b --agent c),
 * and "--" to end flags.
 */

export interface ParsedArgs {
  command: string | undefined
  positionals: string[]
  flags: Flags
}

export interface Flags {
  agent: string[]
  skill: string[]
  repo?: string
  ref?: string
  global: boolean
  yes: boolean
  force: boolean
  json: boolean
  installed: boolean
  help: boolean
  version: boolean
  telemetry: boolean
  live: boolean
}

const ALIASES: Record<string, string> = { a: 'agent', s: 'skill', g: 'global', y: 'yes', f: 'force', h: 'help', v: 'version' }
const LIST_FLAGS = new Set(['agent', 'skill'])
const VALUE_FLAGS = new Set(['repo', 'ref'])
const BOOLEAN_FLAGS = new Set(['global', 'yes', 'force', 'json', 'installed', 'help', 'version', 'telemetry', 'live'])

export const parseArgs = (argv: string[]): ParsedArgs => {
  const flags: Flags = {
    agent: [], skill: [], global: false, yes: false, force: false, json: false,
    installed: false, help: false, version: false, telemetry: true, live: false,
  }
  const positionals: string[] = []

  const setFlag = (name: string, value: string | undefined, next: () => string | undefined) => {
    if (name.startsWith('no-') && BOOLEAN_FLAGS.has(name.slice(3))) {
      (flags as any)[name.slice(3)] = false
      return
    }
    if (BOOLEAN_FLAGS.has(name)) {
      if (value !== undefined && !/^(true|false|1|0)$/i.test(value)) throw new CliError(`--${name} doesn't take a value.`)
      ;(flags as any)[name] = value === undefined ? true : /^(true|1)$/i.test(value)
      return
    }
    if (LIST_FLAGS.has(name) || VALUE_FLAGS.has(name)) {
      const v = value ?? next()
      if (v === undefined || v.startsWith('-')) throw new CliError(`--${name} needs a value.`)
      if (LIST_FLAGS.has(name)) (flags as any)[name].push(...v.split(',').map(s => s.trim()).filter(Boolean))
      else (flags as any)[name] = v.trim()
      return
    }
    throw new CliError(`Unknown option --${name}.`, 2, 'Run `npx panha-skills --help` to see the options.')
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    const next = () => (i + 1 < argv.length ? argv[++i] : undefined)
    if (arg === '--') {
      positionals.push(...argv.slice(i + 1))
      break
    }
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=')
      setFlag(eq === -1 ? arg.slice(2) : arg.slice(2, eq), eq === -1 ? undefined : arg.slice(eq + 1), next)
    } else if (arg.startsWith('-') && arg.length > 1) {
      const letters = arg.slice(1).split('')
      letters.forEach((letter, j) => {
        const name = ALIASES[letter]
        if (!name) throw new CliError(`Unknown option -${letter}.`, 2, 'Run `npx panha-skills --help` to see the options.')
        // Only the last letter of a group can take a value: -a claude-code
        setFlag(name, undefined, j === letters.length - 1 ? next : () => undefined)
      })
    } else {
      positionals.push(arg)
    }
  }

  const [command, ...rest] = positionals
  return { command, positionals: rest, flags }
}
