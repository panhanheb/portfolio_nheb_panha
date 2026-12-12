import { request } from 'node:http'
import type { LiveEvent } from '../src/live/events'

/**
 * Read the live view's event stream (Server-Sent Events) until `count` events arrived or the
 * server ends it. Uses node:http: the CLI tests replace global fetch.
 */
export const readEvents = (url: string, count: number, headers: Record<string, string> = {}) =>
  new Promise<{ ids: number[]; events: LiveEvent[] }>((resolve, reject) => {
    const u = new URL(url)
    const ids: number[] = []
    const events: LiveEvent[] = []
    const req = request({ host: u.hostname, port: u.port, path: u.pathname, headers }, (res) => {
      let buffer = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => {
        buffer += chunk
        let i
        while ((i = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, i)
          buffer = buffer.slice(i + 2)
          const data = frame.match(/^data: (.*)$/m)?.[1]
          if (!data) continue
          ids.push(Number(frame.match(/^id: (\d+)$/m)?.[1]))
          events.push(JSON.parse(data))
          if (events.length >= count) {
            req.destroy()
            resolve({ ids, events })
          }
        }
      })
      res.on('end', () => resolve({ ids, events }))
    })
    req.on('error', e => (events.length ? resolve({ ids, events }) : reject(e)))
    req.end()
  })
