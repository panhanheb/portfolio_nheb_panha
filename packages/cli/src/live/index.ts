import { isAbsolute, relative, sep } from 'node:path'
import type { Env } from '../agents'
import { c, log, onLog } from '../ui'
import { VERSION } from '../version'
import type { LiveEdge, LiveNode, LiveState } from './events'
import { openBrowser } from './open'
import { startLiveServer } from './server'

/*
 * `--live`: a page in your browser that draws the command as it runs (src/live/client.ts).
 * Commands describe what they do as nodes and edges; without --live every call does nothing.
 */

export interface Live {
  readonly on: boolean
  /** Add a node, or change one (only the fields given change). */
  node(patch: Partial<LiveNode> & { id: string }): void
  edge(from: string, to: string, state: LiveState): void
  /** The command finished (or `stopped` on an error): tell the page, give it time to load, then stop the server. */
  end(code: number, summary: string, stopped?: boolean): Promise<void>
}

const OFF: Live = { on: false, node() {}, edge() {}, async end() {} }

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** "~/work/app" for a folder in the home folder, the full path otherwise. */
export const homeLabel = (path: string, home: string) => {
  const rel = relative(home, path)
  if (rel === '') return '~'
  if (rel.startsWith('..') || isAbsolute(rel)) return path
  return `~/${rel.split(sep).join('/')}`
}

/** How long `end` waits for a page that hasn't connected yet (the browser may still be starting). */
const FIRST_VIEW_WAIT_MS = 15_000

export const startLive = async (opts: { enabled: boolean; command: string; env: Env }): Promise<Live> => {
  if (!opts.enabled) return OFF
  let server: Awaited<ReturnType<typeof startLiveServer>>
  try {
    server = await startLiveServer()
  } catch (e) {
    log.warn(`Could not start the live view (${e instanceof Error ? e.message : e}). Carrying on without it.`)
    return OFF
  }

  const nodes = new Map<string, LiveNode>()
  const edges = new Map<string, LiveEdge>()
  let ended = false

  server.send({ type: 'hello', command: opts.command, where: homeLabel(opts.env.cwd, opts.env.home), version: VERSION, startedAt: Date.now() })
  log.info(`Live view: ${c.cyan(server.url)}`)
  if (openBrowser(server.url, opts.env.env)) log.plain(c.dim('  Opening it in your browser. It runs on this computer only.'))
  else log.plain(c.dim('  Open it in your browser. It runs on this computer only.'))
  const stopLog = onLog((level, text) => server.send({ type: 'log', level, text, at: Date.now() }))

  return {
    on: true,
    node(patch) {
      if (ended) return
      const prev = nodes.get(patch.id)
      const node = { rows: [], state: 'idle', ...prev, ...patch } as LiveNode
      if (!node.column || !node.title || !node.icon) throw new Error(`live node ${patch.id} needs a column, title and icon`)
      nodes.set(node.id, node)
      server.send({ type: 'node', node })
    },
    edge(from, to, state) {
      if (ended) return
      const key = `${from}->${to}`
      if (edges.get(key)?.state === state) return
      const edge = { from, to, state }
      edges.set(key, edge)
      server.send({ type: 'edge', edge })
    },
    async end(code, summary, stopped = false) {
      if (ended) return
      ended = true
      server.send({ type: 'end', code, summary, stopped, at: Date.now() })
      stopLog()
      if (!server.everViewed) {
        const until = Date.now() + FIRST_VIEW_WAIT_MS
        const hintAt = Date.now() + 1000
        let hinted = false
        while (!server.everViewed && Date.now() < until) {
          if (!hinted && Date.now() > hintAt) {
            log.plain(c.dim(`Waiting for the live view to open: ${server.url} (Ctrl+C to skip)`))
            hinted = true
          }
          await sleep(100)
        }
      }
      // Let the last events reach the page; it keeps the result after the CLI exits.
      await sleep(400)
      await server.close()
    },
  }
}
