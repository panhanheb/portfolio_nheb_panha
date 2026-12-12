/*
 * The live install flow: a small graph of steps in four columns (source, check, install,
 * agents), joined by wires that light up as the work moves along them. Drawn by two pages
 * that must look the same:
 *
 *   packages/cli/src/live/client.ts         `panha-skills add --live`, served on 127.0.0.1
 *   app/components/registry/LiveInstall.vue the skills site's home page (a preview in the browser)
 *
 * Types, colours, icons and labels live here so both stay in step.
 */
import { agentDirLabel, type AgentDefinition, type AgentScope } from './agents'

/** idle: not reached yet · waiting: answer in the terminal · running · done · skipped · failed */
export type LiveState = 'idle' | 'waiting' | 'running' | 'done' | 'skipped' | 'failed'

/** The four columns, left to right. */
export type LiveColumn = 'source' | 'check' | 'install' | 'output'

export type LiveIcon = 'plan' | 'index' | 'archive' | 'check' | 'install' | 'agent' | 'lock'

export interface LiveRow {
  label: string
  value: string
  state?: LiveState
}

export interface LiveNode {
  id: string
  column: LiveColumn
  icon: LiveIcon
  title: string
  subtitle?: string
  state: LiveState
  rows: LiveRow[]
  /** One line under the rows, e.g. why it failed, or "Answer in the terminal". */
  note?: string
}

export interface LiveEdge {
  from: string
  to: string
  state: LiveState
}

export type LogLevel = 'plain' | 'info' | 'step' | 'success' | 'warn' | 'error'

export const edgeKey = (from: string, to: string) => `${from}->${to}`

/** One colour per column: source cyan, check green, install amber, agents violet. */
export const LIVE_COLORS: Record<LiveColumn, string> = { source: '#22d3ee', check: '#4ade80', install: '#fbbf24', output: '#a78bfa' }

export const LIVE_STATE_LABEL: Record<LiveState, string> = {
  idle: 'queued',
  waiting: 'your turn',
  running: 'running',
  done: 'done',
  skipped: 'skipped',
  failed: 'failed',
}

/** The mark in front of a node's row. */
export const LIVE_ROW_MARK: Record<LiveState, string> = { idle: '·', waiting: '?', running: '•', done: '✓', skipped: '–', failed: '✕' }

/** The mark in front of a terminal line (the CLI's own symbols, src/ui.ts). */
export const LIVE_LOG_MARK: Record<LogLevel, string> = { plain: ' ', info: 'i', step: '>', success: '✔', warn: '!', error: '✖' }

/** 24×24 stroke icons (SVG path data). */
export const LIVE_ICONS: Record<LiveIcon | 'logo', string> = {
  logo: 'M4 6h5v5H4z M15 13h5v5h-5z M9 8.5h3a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2',
  plan: 'M9 6h11 M9 12h11 M9 18h11 M4 6l1 1 2-2 M4 12l1 1 2-2 M4 18l1 1 2-2',
  index: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  archive: 'M3 7.5 12 3l9 4.5-9 4.5z M3 7.5v9L12 21l9-4.5v-9 M12 12v9',
  check: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z M8.5 12l2.5 2.5 4.5-5',
  install: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M12 10v6 M9 13l3 3 3-3',
  agent: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M7 10l3 2-3 2 M12.5 15h4.5',
  lock: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M8 14h8 M8 17.5h5',
}

/** Where a wire leaves and enters a node card, measured from the card's top. */
export const LIVE_PORT_Y = 25

/**
 * The folders `add` writes a skill to, one per folder: agents that read the same folder
 * (Codex and "Other agents" both use .agents/skills) share one copy, as the CLI does.
 *   installTargets([claude, codex], 'project', 'x') -> [{ folder: '.claude/skills/x', agents: ['Claude Code'] }, ...]
 */
export const installTargets = (agents: readonly AgentDefinition[], scope: AgentScope, slug: string) => {
  const folders = new Map<string, string[]>()
  for (const agent of agents) {
    const folder = `${agentDirLabel(agent, scope)}/${slug}`
    folders.set(folder, [...(folders.get(folder) ?? []), agent.name])
  }
  return [...folders].map(([folder, names]) => ({ folder, agents: names }))
}

/** A cubic Bézier from one card's right edge to the next card's left edge. */
export const wirePath = (x1: number, y1: number, x2: number, y2: number) => {
  const dx = Math.max(40, Math.abs(x2 - x1) * 0.45)
  const f = (n: number) => n.toFixed(1)
  return `M ${f(x1)} ${f(y1)} C ${f(x1 + dx)} ${f(y1)}, ${f(x2 - dx)} ${f(y2)}, ${f(x2)} ${f(y2)}`
}
