/*
 * What the CLI sends to the live view (`add --live`): a small graph that changes as the
 * command runs. Shared by the CLI (src/live/index.ts) and the page (src/live/client.ts).
 * The graph's types come from shared/liveFlow.ts, which the skills site's home page uses too.
 *
 * The page only draws what it gets: every node and edge is sent whole each time it changes,
 * and the page keeps the last copy of each, in the order they first arrived.
 */
import type { LiveEdge, LiveNode, LogLevel } from '#shared/liveFlow'

export type { LiveColumn, LiveEdge, LiveIcon, LiveNode, LiveRow, LiveState, LogLevel } from '#shared/liveFlow'
export { edgeKey } from '#shared/liveFlow'

export type LiveEvent =
  | { type: 'hello'; command: string; where: string; version: string; startedAt: number }
  | { type: 'node'; node: LiveNode }
  | { type: 'edge'; edge: LiveEdge }
  | { type: 'log'; level: LogLevel; text: string; at: number }
  /** stopped: the command ended early on an error (rather than finishing with some failures). */
  | { type: 'end'; code: number; summary: string; stopped: boolean; at: number }
