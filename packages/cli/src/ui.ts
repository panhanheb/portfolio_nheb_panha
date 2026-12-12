import { createInterface } from 'node:readline/promises'

/*
 * Terminal output and prompts. Colors respect NO_COLOR / FORCE_COLOR and turn off when output
 * is piped. Prompts only run in an interactive terminal; commands check isInteractive() first
 * and fall back to flags (--yes, --agent, --global) otherwise.
 */

/** An error with a message meant for the user (no stack trace) and an exit code. */
export class CliError extends Error {
  constructor(message: string, readonly exitCode = 1, readonly hint?: string) {
    super(message)
  }
}

const colorOn = () => {
  if (process.env.NO_COLOR) return false
  if (process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0') return true
  return !!process.stdout.isTTY && process.env.TERM !== 'dumb'
}

const wrap = (open: number, close: number) => (s: string | number) => (colorOn() ? `\u001b[${open}m${s}\u001b[${close}m` : String(s))

export const c = {
  bold: wrap(1, 22),
  dim: wrap(2, 22),
  red: wrap(31, 39),
  green: wrap(32, 39),
  yellow: wrap(33, 39),
  blue: wrap(34, 39),
  cyan: wrap(36, 39),
  gray: wrap(90, 39),
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g
const visibleLength = (s: string) => s.replace(ANSI, '').length

export type LogLevel = 'plain' | 'info' | 'step' | 'success' | 'warn' | 'error'
type LogListener = (level: LogLevel, text: string) => void
const logListeners = new Set<LogListener>()

/** Also get every line written with `log` (without colors); the live view shows them. Returns an unsubscribe. */
export const onLog = (listener: LogListener) => {
  logListeners.add(listener)
  return () => { logListeners.delete(listener) }
}

const tap = (level: LogLevel, msg: string) => {
  if (!logListeners.size) return
  const text = msg.replace(ANSI, '')
  for (const listener of logListeners) listener(level, text)
}

export const log = {
  plain: (msg = '') => { console.log(msg); tap('plain', msg) },
  info: (msg: string) => { console.log(`${c.cyan('i')} ${msg}`); tap('info', msg) },
  step: (msg: string) => { console.log(`${c.blue('>')} ${msg}`); tap('step', msg) },
  success: (msg: string) => { console.log(`${c.green('✔')} ${msg}`); tap('success', msg) },
  warn: (msg: string) => { console.warn(`${c.yellow('!')} ${msg}`); tap('warn', msg) },
  error: (msg: string) => { console.error(`${c.red('✖')} ${msg}`); tap('error', msg) },
}

/** Columns padded to the widest cell (ANSI colors don't count toward the width). */
export const table = (rows: string[][], gap = 2): string => {
  const widths: number[] = []
  for (const row of rows) row.forEach((cell, i) => { widths[i] = Math.max(widths[i] ?? 0, visibleLength(cell)) })
  return rows
    .map(row => row.map((cell, i) => (i === row.length - 1 ? cell : cell + ' '.repeat((widths[i] ?? 0) - visibleLength(cell) + gap))).join('').trimEnd())
    .join('\n')
}

export const truncate = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

/** True in a real terminal session (not CI, not piped). */
export const isInteractive = () => !!process.stdin.isTTY && !!process.stdout.isTTY && !process.env.CI

const ask = async (question: string): Promise<string> => {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  // Ctrl+C or Ctrl+D cancels the command (exit code 130) instead of leaving it waiting.
  const cancel = new AbortController()
  rl.on('SIGINT', () => cancel.abort())
  rl.on('close', () => cancel.abort())
  try {
    return (await rl.question(question, { signal: cancel.signal })).trim()
  } catch {
    process.stdout.write('\n')
    throw new CliError('Cancelled.', 130)
  } finally {
    rl.close()
  }
}

/** Yes/no question. Enter picks the default. */
export const confirm = async (question: string, defaultYes = false): Promise<boolean> => {
  const answer = (await ask(`${c.cyan('?')} ${question} ${c.dim(defaultYes ? '(Y/n)' : '(y/N)')} `)).toLowerCase()
  if (!answer) return defaultYes
  return answer === 'y' || answer === 'yes'
}

export interface Choice {
  value: string
  label: string
  hint?: string
  selected?: boolean
}

/** Pick one option by number. Enter picks the default (first selected, else the first). */
export const select = async (question: string, choices: Choice[]): Promise<string> => {
  const def = Math.max(0, choices.findIndex(ch => ch.selected))
  console.log(`${c.cyan('?')} ${question}`)
  choices.forEach((ch, i) => console.log(`  ${c.bold(String(i + 1))}. ${ch.label}${ch.hint ? c.dim(`  ${ch.hint}`) : ''}`))
  for (;;) {
    const answer = await ask(`  ${c.dim(`Number (Enter = ${def + 1}):`)} `)
    if (!answer) return choices[def]!.value
    const n = Number(answer)
    if (Number.isInteger(n) && n >= 1 && n <= choices.length) return choices[n - 1]!.value
    log.warn(`Type a number from 1 to ${choices.length}.`)
  }
}

/** Pick several options: numbers separated by commas or spaces, "all", or Enter for the preselected ones. */
export const multiselect = async (question: string, choices: Choice[]): Promise<string[]> => {
  console.log(`${c.cyan('?')} ${question}`)
  choices.forEach((ch, i) =>
    console.log(`  ${ch.selected ? c.green('◉') : c.dim('○')} ${c.bold(String(i + 1))}. ${ch.label}${ch.hint ? c.dim(`  ${ch.hint}`) : ''}`))
  const preselected = choices.filter(ch => ch.selected).map(ch => ch.value)
  for (;;) {
    const answer = await ask(`  ${c.dim(`Numbers, e.g. 1,3 or "all"${preselected.length ? ' (Enter = ◉ ones)' : ''}:`)} `)
    if (!answer && preselected.length) return preselected
    if (answer.toLowerCase() === 'all') return choices.map(ch => ch.value)
    const picks = answer.split(/[\s,]+/).filter(Boolean).map(Number)
    if (picks.length && picks.every(n => Number.isInteger(n) && n >= 1 && n <= choices.length)) {
      return [...new Set(picks)].map(n => choices[n - 1]!.value)
    }
    log.warn(`Type one or more numbers from 1 to ${choices.length}.`)
  }
}
