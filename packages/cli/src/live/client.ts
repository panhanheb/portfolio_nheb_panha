import { LIVE_COLORS as COLOR, LIVE_ICONS as ICONS, LIVE_LOG_MARK as LOG_MARK, LIVE_PORT_Y as PORT_Y, LIVE_ROW_MARK as ROW_MARK, LIVE_STATE_LABEL as STATE_LABEL, wirePath } from '#shared/liveFlow'
import type { LiveColumn, LiveEdge, LiveEvent, LiveIcon, LiveNode, LiveRow, LiveState, LogLevel } from './events'

/*
 * The live view page (served by src/live/server.ts, bundled by build.mjs). It listens to the
 * CLI's event stream and draws the install as a graph: four columns of nodes, joined by
 * wires that light up as data moves along them.
 *
 * Everything from the stream is written with textContent: no HTML from events, ever.
 * Events are played back a little apart (not faster than ~9 steps a second) so each step can
 * be seen; a page that opens late catches up faster.
 */

const COLUMNS: { id: LiveColumn; label: string; hint: string }[] = [
  { id: 'source', label: 'Source', hint: 'Plan, registry index and GitHub archive' },
  { id: 'check', label: 'Check', hint: 'Every skill validated before writing' },
  { id: 'install', label: 'Install', hint: 'Folders written, or kept as they are' },
  { id: 'output', label: 'Agents', hint: 'Where each agent will find the skills' },
]

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ----------------------------------- DOM ----------------------------------- */

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  return el
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const s = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] => {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

const icon = (name: LiveIcon | 'logo') => {
  const svg = s('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' })
  svg.append(s('path', { d: ICONS[name] ?? ICONS.plan }))
  return svg
}

/* ---------------------------------- Layout ---------------------------------- */

const app = document.getElementById('app')!

const bar = h('header', 'bar')
const brand = h('div', 'brand')
const logo = h('span', 'logo')
logo.append(icon('logo'))
brand.append(logo, h('strong', undefined, 'panha-skills'), h('span', 'slash', '/'), h('span', 'brand-sub', 'Live install'))
const cmd = h('code', 'cmd', 'connecting…')
const barRight = h('div', 'bar-right')
const where = h('span', 'where')
const status = h('span', 'status status--idle')
status.setAttribute('role', 'status')
status.setAttribute('aria-live', 'polite')
const statusText = h('span', undefined, 'Connecting')
status.append(h('i'), statusText)
const timer = h('span', 'timer', '0.0 s')
barRight.append(where, status, timer)
bar.append(brand, cmd, barRight)

const stage = h('main', 'stage')
const banner = h('div', 'banner')
banner.hidden = true
banner.setAttribute('role', 'status')
const bannerMark = h('span', 'banner-mark')
const bannerText = h('div', 'banner-text')
const bannerTitle = h('strong')
const bannerBody = h('p')
bannerText.append(bannerTitle, bannerBody)
banner.append(bannerMark, bannerText)

const canvas = h('div', 'canvas')
const wires = s('svg', { class: 'wires', 'aria-hidden': 'true' })
const defs = s('defs')
wires.append(defs)
canvas.append(wires)

const columnNodes = new Map<LiveColumn, HTMLElement>()
COLUMNS.forEach((col, i) => {
  const section = h('section', 'col')
  section.dataset.column = col.id
  section.setAttribute('aria-label', col.label)
  const head = h('header', 'col-head')
  const title = h('h2')
  title.append(h('span', 'col-num', String(i + 1).padStart(2, '0')), document.createTextNode(` ${col.label}`))
  head.append(title, h('p', undefined, col.hint))
  const list = h('div', 'nodes')
  section.append(head, list)
  canvas.append(section)
  columnNodes.set(col.id, list)
})

const legend = h('ul', 'legend')
for (const state of ['idle', 'running', 'waiting', 'done', 'skipped', 'failed'] as LiveState[]) {
  const li = h('li', `legend-item legend--${state}`)
  li.append(h('i'), document.createTextNode(STATE_LABEL[state]))
  legend.append(li)
}

stage.append(banner, canvas, legend)

const consoleBox = h('section', 'console')
consoleBox.setAttribute('aria-label', 'Terminal output')
const consoleHead = h('header', 'console-head')
const consoleCount = h('span', 'console-count', '')
consoleHead.append(h('span', undefined, 'Terminal output'), consoleCount)
const lines = h('ol', 'lines')
consoleBox.append(consoleHead, lines)

const foot = h('footer', 'foot', 'Served by panha-skills on 127.0.0.1: nothing on this page leaves your computer.')

app.append(bar, stage, consoleBox, foot)

/* ---------------------------------- Nodes ---------------------------------- */

interface NodeView {
  el: HTMLElement
  title: HTMLElement
  sub: HTMLElement
  badge: HTMLElement
  rows: HTMLElement
  note: HTMLElement
  tile: HTMLElement
  icon?: string
  state?: LiveState
}

const nodes = new Map<string, LiveNode>()
const nodeViews = new Map<string, NodeView>()

const createNode = (node: LiveNode): NodeView => {
  const el = h('article', 'node')
  el.dataset.column = node.column
  // Shown once a wire is attached (drawWires sets data-in / data-out).
  el.append(h('span', 'port port--in'), h('span', 'port port--out'))
  const head = h('div', 'node-head')
  const tile = h('span', 'node-icon')
  const text = h('div', 'node-text')
  const title = h('h3')
  const sub = h('p', 'node-sub')
  text.append(title, sub)
  const badge = h('span', 'badge')
  head.append(tile, text, badge)
  const rows = h('dl', 'rows')
  const note = h('p', 'note')
  el.append(head, rows, note)
  columnNodes.get(node.column)?.append(el)
  return { el, title, sub, badge, rows, note, tile }
}

const renderRows = (container: HTMLElement, rows: LiveRow[]) => {
  container.replaceChildren(...rows.slice(0, 12).map((row) => {
    const line = h('div', `row row--${row.state ?? 'idle'}`)
    const value = h('dd', undefined, row.value)
    value.title = row.value
    const label = h('dt', undefined, row.label)
    label.title = row.label
    line.append(h('span', 'row-mark', ROW_MARK[row.state ?? 'idle'] ?? '·'), label, value)
    return line
  }))
  container.hidden = rows.length === 0
}

const renderNode = (node: LiveNode) => {
  const view = nodeViews.get(node.id) ?? createNode(node)
  nodeViews.set(node.id, view)
  const changed = view.state !== undefined && view.state !== node.state
  view.el.className = `node node--${node.state}${changed && !reduceMotion ? ' node--flash' : ''}`
  view.el.setAttribute('aria-label', `${node.title}: ${STATE_LABEL[node.state] ?? node.state}`)
  view.title.textContent = node.title
  view.sub.textContent = node.subtitle ?? ''
  view.sub.title = node.subtitle ?? ''
  view.sub.hidden = !node.subtitle
  view.badge.textContent = STATE_LABEL[node.state] ?? node.state
  if (view.icon !== node.icon) {
    view.tile.replaceChildren(icon(node.icon))
    view.icon = node.icon
  }
  renderRows(view.rows, node.rows ?? [])
  view.note.textContent = node.note ?? ''
  view.note.hidden = !node.note
  if (changed && !reduceMotion) setTimeout(() => view.el.classList.remove('node--flash'), 650)
  view.state = node.state
}

/* ---------------------------------- Wires ---------------------------------- */

interface WireView {
  group: SVGGElement
  glow: SVGPathElement
  line: SVGPathElement
  gradient: SVGLinearGradientElement
  d: string
  state?: LiveState
  runner?: SVGCircleElement
}

const edges = new Map<string, LiveEdge>()
const wireViews = new Map<string, WireView>()
let wireCount = 0

const createWire = (edge: LiveEdge): WireView => {
  const id = `wire-${++wireCount}`
  const gradient = s('linearGradient', { id, gradientUnits: 'userSpaceOnUse' })
  const from = nodes.get(edge.from)?.column ?? 'source'
  const to = nodes.get(edge.to)?.column ?? 'output'
  gradient.append(s('stop', { offset: '0', 'stop-color': COLOR[from] }), s('stop', { offset: '1', 'stop-color': COLOR[to] }))
  defs.append(gradient)
  const group = s('g', { class: 'wire' })
  const glow = s('path', { class: 'wire-glow', stroke: `url(#${id})` })
  const line = s('path', { class: 'wire-line', stroke: `url(#${id})` })
  group.append(glow, line)
  wires.append(group)
  return { group, glow, line, gradient, d: '' }
}

/** A light that runs along the wire: forever while running, once when it turns done. */
const runner = (view: WireView, once: boolean) => {
  if (reduceMotion || !view.d) return
  const dot = s('circle', { r: once ? 3.2 : 2.6, class: 'runner' })
  const motion = s('animateMotion', { dur: once ? '0.8s' : '1.3s', repeatCount: once ? '1' : 'indefinite', begin: 'indefinite', path: view.d, fill: 'freeze' })
  dot.append(motion)
  view.group.append(dot)
  ;(motion as unknown as SVGAnimationElement).beginElement?.()
  if (once) setTimeout(() => dot.remove(), 900)
  return dot
}

const renderWire = (edge: LiveEdge) => {
  const key = `${edge.from}->${edge.to}`
  const view = wireViews.get(key) ?? createWire(edge)
  wireViews.set(key, view)
  view.group.setAttribute('class', `wire wire--${edge.state}`)
  if (view.state !== edge.state) {
    view.runner?.remove()
    view.runner = undefined
    if (edge.state === 'running') view.runner = runner(view, false)
    else if (edge.state === 'done' && view.state) runner(view, true)
    view.state = edge.state
  }
}

const drawWires = () => {
  const box = canvas.getBoundingClientRect()
  wires.setAttribute('width', String(canvas.scrollWidth))
  wires.setAttribute('height', String(canvas.scrollHeight))
  for (const [key, edge] of edges) {
    const view = wireViews.get(key)
    const a = nodeViews.get(edge.from)?.el
    const b = nodeViews.get(edge.to)?.el
    if (!view) continue
    if (!a || !b || a.offsetParent === null || b.offsetParent === null) {
      view.group.setAttribute('visibility', 'hidden')
      continue
    }
    view.group.removeAttribute('visibility')
    a.dataset.out = ''
    b.dataset.in = ''
    const ra = a.getBoundingClientRect()
    const rb = b.getBoundingClientRect()
    const x1 = ra.right - box.left + 4
    const y1 = ra.top - box.top + PORT_Y
    const x2 = rb.left - box.left - 4
    const y2 = rb.top - box.top + PORT_Y
    const d = wirePath(x1, y1, x2, y2)
    if (d === view.d) continue
    view.d = d
    view.line.setAttribute('d', d)
    view.glow.setAttribute('d', d)
    view.gradient.setAttribute('x1', x1.toFixed(1))
    view.gradient.setAttribute('y1', y1.toFixed(1))
    view.gradient.setAttribute('x2', x2.toFixed(1))
    view.gradient.setAttribute('y2', y2.toFixed(1))
    view.runner?.querySelector('animateMotion')?.setAttribute('path', d)
    if (view.state === 'running' && !view.runner) view.runner = runner(view, false)
  }
}

let frame = 0
const scheduleDraw = () => {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    drawWires()
  })
}
new ResizeObserver(scheduleDraw).observe(canvas)
window.addEventListener('resize', scheduleDraw)

/* --------------------------------- Status ---------------------------------- */

let hello: Extract<LiveEvent, { type: 'hello' }> | null = null
let end: Extract<LiveEvent, { type: 'end' }> | null = null
let disconnected = false

const setStatus = () => {
  let kind = 'idle'
  let text = 'Connecting'
  if (end) {
    kind = end.code === 0 ? 'done' : end.code === 130 ? 'idle' : 'failed'
    text = end.code === 0 ? 'Done' : end.code === 130 ? 'Cancelled' : end.stopped ? 'Stopped' : 'Finished with errors'
  } else if (disconnected) {
    kind = 'failed'
    text = 'CLI stopped'
  } else if (hello) {
    const waiting = [...nodes.values()].some(n => n.state === 'waiting')
    kind = waiting ? 'waiting' : 'running'
    text = waiting ? 'Answer in the terminal' : 'Running'
  }
  status.className = `status status--${kind}`
  statusText.textContent = text
  document.title = `${end ? (end.code === 0 ? '✓' : '✕') : '●'} ${hello?.command ?? 'panha-skills'} · live`
}

const tick = () => {
  if (!hello) return
  const stop = end?.at ?? Date.now()
  timer.textContent = `${(Math.max(0, stop - hello.startedAt) / 1000).toFixed(1)} s`
}
setInterval(tick, 100)

const showBanner = () => {
  if (!end) return
  const ok = end.code === 0
  banner.className = `banner banner--${ok ? 'done' : end.code === 130 ? 'idle' : 'failed'}`
  bannerMark.textContent = ok ? '✓' : end.code === 130 ? '–' : '✕'
  bannerTitle.textContent = ok ? 'Install finished' : end.code === 130 ? 'Cancelled' : end.stopped ? 'Install stopped' : 'Finished with errors'
  bannerBody.textContent = `${end.summary || (ok ? 'Done.' : 'See the terminal for details.')} The CLI has exited; this page keeps the result until you close it.`
  banner.hidden = false
  scheduleDraw()
}

/* ----------------------------------- Log ----------------------------------- */

let logCount = 0
const addLog = (level: LogLevel, text: string) => {
  if (!text.trim() && level === 'plain') return
  const nearBottom = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 40
  const li = h('li', `line line--${level}`)
  li.append(h('span', 'line-mark', LOG_MARK[level] ?? ' '), h('span', 'line-text', text))
  lines.append(li)
  while (lines.childElementCount > 1000) lines.firstElementChild?.remove()
  logCount++
  consoleCount.textContent = `${logCount} line${logCount === 1 ? '' : 's'}`
  if (nearBottom) lines.scrollTop = lines.scrollHeight
}

/* --------------------------------- Playback -------------------------------- */

const isEvent = (v: unknown): v is LiveEvent =>
  !!v && typeof v === 'object' && typeof (v as { type?: unknown }).type === 'string'

const apply = (event: LiveEvent) => {
  switch (event.type) {
    case 'hello':
      hello = event
      cmd.textContent = event.command
      cmd.title = event.command
      where.textContent = event.where
      where.title = `Working folder: ${event.where}`
      break
    case 'node':
      nodes.set(event.node.id, event.node)
      renderNode(event.node)
      break
    case 'edge':
      edges.set(`${event.edge.from}->${event.edge.to}`, event.edge)
      renderWire(event.edge)
      break
    case 'log':
      addLog(event.level, String(event.text))
      break
    case 'end':
      end = event
      for (const view of wireViews.values()) { view.runner?.remove(); view.runner = undefined }
      showBanner()
      break
  }
  setStatus()
  tick()
}

/** A change worth a pause, so it can be seen. Idle nodes and wires (the layout) appear at once. */
const visible = (event: LiveEvent) =>
  (event.type === 'node' && event.node.state !== 'idle') || (event.type === 'edge' && event.edge.state !== 'idle')

const queue: LiveEvent[] = []
let playing = false

const play = () => {
  if (playing) return
  playing = true
  const step = () => {
    while (queue.length) {
      const event = queue.shift()!
      apply(event)
      if (visible(event) && !reduceMotion) break
    }
    scheduleDraw()
    if (queue.length) setTimeout(step, queue.length > 30 ? 40 : 110)
    else playing = false
  }
  step()
}

/* --------------------------------- Stream ---------------------------------- */

let failures = 0
const source = new EventSource('events')
source.onmessage = (message) => {
  failures = 0
  let event: unknown
  try { event = JSON.parse(message.data) } catch { return }
  if (!isEvent(event)) return
  if (event.type === 'end') source.close()
  queue.push(event)
  play()
}
source.onerror = () => {
  if (end || queue.some(e => e.type === 'end')) return source.close()
  if (++failures >= 3) {
    source.close()
    disconnected = true
    setStatus()
  }
}
setStatus()
