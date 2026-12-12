import { randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { LiveEvent } from './events'

/*
 * The live view's web server, on this machine only (127.0.0.1, a free port). It serves one page
 * and a stream of events (Server-Sent Events); nothing is sent to any other server.
 *
 * Safety rules:
 *   - every URL starts with a random 128-bit token, so other pages and programs can't find it
 *   - the Host header must be 127.0.0.1:<port> or localhost:<port> (no DNS rebinding)
 *   - read-only: GET and HEAD only; the page can watch the install, never change it
 *   - a strict Content-Security-Policy: the page loads only its own script and styles, and
 *     the script writes text with textContent (no HTML from events)
 */

// The page's script and styles, bundled into strings by build.mjs (src/live/client.ts, style.css).
declare const __LIVE_JS__: string | undefined
declare const __LIVE_CSS__: string | undefined

const CLIENT_JS = typeof __LIVE_JS__ === 'string'
  ? __LIVE_JS__
  : 'document.getElementById("app").textContent = "Build the CLI (npm run build) to get the live view."'
const CLIENT_CSS = typeof __LIVE_CSS__ === 'string' ? __LIVE_CSS__ : ''

const MAX_VIEWERS = 8
/** Log lines kept for pages that open late (nodes and edges are always kept). */
const MAX_KEPT_LOGS = 2000
const HEARTBEAT_MS = 15_000

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<title>panha-skills · live install</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="app"></div>
<script src="app.js" defer></script>
</body>
</html>
`

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
}

export interface LiveServer {
  /** http://127.0.0.1:<port>/<token>/ */
  url: string
  /** Send an event to every open page, and keep it for pages that open later. */
  send(event: LiveEvent): void
  /** Pages watching now. */
  readonly viewers: number
  /** True once a page has connected. */
  readonly everViewed: boolean
  close(): Promise<void>
}

export const startLiveServer = async (): Promise<LiveServer> => {
  const token = randomBytes(16).toString('hex')
  const base = `/${token}/`
  const kept: { id: number; text: string }[] = []
  const viewers = new Set<ServerResponse>()
  let nextId = 1
  let keptLogs = 0
  let everViewed = false
  let port = 0

  const reply = (res: ServerResponse, status: number, type: string, body: string, head: boolean) => {
    res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) })
    res.end(head ? undefined : body)
  }

  const stream = (req: IncomingMessage, res: ServerResponse) => {
    if (viewers.size >= MAX_VIEWERS) return reply(res, 503, 'text/plain; charset=utf-8', 'Too many open pages.', false)
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/event-stream; charset=utf-8',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    // A page that reconnects gets only what it missed.
    const last = Number(req.headers['last-event-id'])
    res.write('retry: 1000\n\n')
    for (const frame of kept) if (!(Number.isFinite(last) && frame.id <= last)) res.write(frame.text)
    viewers.add(res)
    everViewed = true
    req.on('close', () => viewers.delete(res))
  }

  const server = createServer((req, res) => {
    const host = (req.headers.host ?? '').toLowerCase()
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return reply(res, 403, 'text/plain; charset=utf-8', 'Forbidden', false)
    const head = req.method === 'HEAD'
    if (req.method !== 'GET' && !head) {
      res.setHeader('Allow', 'GET, HEAD')
      return reply(res, 405, 'text/plain; charset=utf-8', 'Method not allowed', head)
    }
    const path = (req.url ?? '').split('?')[0]
    if (path === base) return reply(res, 200, 'text/html; charset=utf-8', PAGE, head)
    if (path === `${base}app.js`) return reply(res, 200, 'text/javascript; charset=utf-8', CLIENT_JS, head)
    if (path === `${base}app.css`) return reply(res, 200, 'text/css; charset=utf-8', CLIENT_CSS, head)
    if (path === `${base}events` && !head) return stream(req, res)
    return reply(res, 404, 'text/plain; charset=utf-8', 'Not found', head)
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })
  port = (server.address() as AddressInfo).port
  // Never keep the CLI running just for the live view.
  server.unref()

  const heartbeat = setInterval(() => { for (const res of viewers) res.write(': ping\n\n') }, HEARTBEAT_MS)
  heartbeat.unref()

  return {
    url: `http://127.0.0.1:${port}${base}`,
    send(event) {
      const id = nextId++
      const text = `id: ${id}\ndata: ${JSON.stringify(event)}\n\n`
      if (event.type !== 'log' || keptLogs++ < MAX_KEPT_LOGS) kept.push({ id, text })
      for (const res of viewers) res.write(text)
    },
    get viewers() { return viewers.size },
    get everViewed() { return everViewed },
    close() {
      clearInterval(heartbeat)
      for (const res of viewers) res.end()
      viewers.clear()
      return new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections?.()
      })
    },
  }
}
