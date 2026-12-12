import { request } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import type { LiveEvent } from '../src/live/events'
import { homeLabel } from '../src/live'
import { openBrowser } from '../src/live/open'
import { startLiveServer, type LiveServer } from '../src/live/server'
import { readEvents } from './sse'

/* The live view's local server (`add --live`): what it serves, and what it refuses. */

interface Reply { status: number; headers: Record<string, string | string[] | undefined>; body: string }

const get = (url: string, opts: { host?: string; method?: string; headers?: Record<string, string> } = {}) =>
  new Promise<Reply>((resolve, reject) => {
    const u = new URL(url)
    const req = request({
      host: u.hostname,
      port: u.port,
      path: u.pathname,
      method: opts.method ?? 'GET',
      headers: { ...(opts.host ? { host: opts.host } : {}), ...opts.headers },
    }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (d) => { body += d })
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }))
    })
    req.on('error', reject)
    req.end()
  })

let server: LiveServer | null = null
afterEach(async () => {
  await server?.close()
  server = null
})

const log = (text: string): LiveEvent => ({ type: 'log', level: 'info', text, at: 1 })

describe('live view server', () => {
  it('listens on 127.0.0.1 under a random token, with a strict policy', async () => {
    server = await startLiveServer()
    expect(server.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\/$/)
    const page = await get(server.url)
    expect(page.status).toBe(200)
    expect(page.headers['content-type']).toMatch(/text\/html/)
    expect(page.headers['content-security-policy']).toMatch(/default-src 'none'; script-src 'self'/)
    expect(page.headers['x-frame-options']).toBe('DENY')
    expect(page.headers['cache-control']).toBe('no-store')
    expect(page.body).toMatch(/<script src="app.js"/)
    expect((await get(`${server.url}app.js`)).headers['content-type']).toMatch(/text\/javascript/)
    expect((await get(`${server.url}app.css`)).headers['content-type']).toMatch(/text\/css/)
  })

  it('refuses other paths, other hosts and writes', async () => {
    server = await startLiveServer()
    const origin = new URL(server.url).origin
    expect((await get(`${origin}/`)).status).toBe(404)
    expect((await get(`${origin}/${'0'.repeat(32)}/`)).status).toBe(404)
    expect((await get(`${server.url}../etc/passwd`)).status).toBe(404)
    // DNS rebinding: a page on evil.example resolving to 127.0.0.1 sends its own Host.
    expect((await get(server.url, { host: `evil.example:${new URL(server.url).port}` })).status).toBe(403)
    expect((await get(server.url, { host: `localhost:${new URL(server.url).port}` })).status).toBe(200)
    const post = await get(`${server.url}events`, { method: 'POST' })
    expect(post.status).toBe(405)
    expect(post.headers.allow).toBe('GET, HEAD')
  })

  it('replays what a late page missed, then streams; a reconnect gets only the rest', async () => {
    server = await startLiveServer()
    server.send(log('one'))
    server.send(log('two'))
    expect(server.everViewed).toBe(false)
    const first = readEvents(`${server.url}events`, 3)
    await new Promise(r => setTimeout(r, 50))
    expect(server.everViewed).toBe(true)
    server.send(log('three'))
    const { ids, events } = await first
    expect(events.map(e => (e as { text: string }).text)).toEqual(['one', 'two', 'three'])

    const again = await readEvents(`${server.url}events`, 1, { 'last-event-id': String(ids[1]) })
    expect(again.events.map(e => (e as { text: string }).text)).toEqual(['three'])
  })

  it('writes events as one JSON line each (no stream injection through text)', async () => {
    server = await startLiveServer()
    server.send(log('line\n\ndata: {"type":"end"}\n\n<script>alert(1)</script>'))
    server.send(log('next'))
    const { events } = await readEvents(`${server.url}events`, 2)
    expect(events[0]).toMatchObject({ type: 'log', text: 'line\n\ndata: {"type":"end"}\n\n<script>alert(1)</script>' })
    expect(events[1]).toMatchObject({ type: 'log', text: 'next' })
  })
})

describe('live view helpers', () => {
  it('only opens its own URL, and not with BROWSER=none', () => {
    expect(openBrowser('https://example.com/', {})).toBe(false)
    expect(openBrowser('http://127.0.0.1:1234/abc/', {})).toBe(false)
    expect(openBrowser(`http://127.0.0.1:1234/${'a'.repeat(32)}/" & calc`, {})).toBe(false)
    expect(openBrowser(`http://127.0.0.1:1234/${'a'.repeat(32)}/`, { BROWSER: 'none' })).toBe(false)
  })
  it('shortens folders in the home folder', () => {
    const home = process.platform === 'win32' ? 'C:\\Users\\me' : '/home/me'
    const sub = process.platform === 'win32' ? 'C:\\Users\\me\\work\\app' : '/home/me/work/app'
    const other = process.platform === 'win32' ? 'D:\\work' : '/srv/work'
    expect(homeLabel(sub, home)).toBe('~/work/app')
    expect(homeLabel(home, home)).toBe('~')
    expect(homeLabel(other, home)).toBe(other)
  })
})
