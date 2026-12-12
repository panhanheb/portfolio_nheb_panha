<template>
  <div>
    <!-- Choices -->
    <!-- Each label sits on top, each control in a 42px row, so they line up when side by side. -->
    <form class="flex flex-wrap items-start gap-x-6 gap-y-4" @submit.prevent="run()">
      <div class="w-full sm:w-64">
        <label for="live-skill" class="label">Skill</label>
        <select id="live-skill" v-model="slug" class="input !h-[42px] !py-0" :disabled="!choices.length">
          <option v-if="!choices.length" value="">Loading skills…</option>
          <option v-for="s in choices" :key="s.slug" :value="s.slug">{{ s.title }}</option>
        </select>
      </div>

      <div role="group" aria-labelledby="live-agents" class="min-w-0">
        <span id="live-agents" class="label">Agents</span>
        <div class="flex min-h-[42px] flex-wrap items-center gap-1.5">
          <button
            v-for="a in AGENT_CHOICES"
            :key="a.id"
            type="button"
            class="filter-btn !px-3 !py-1 !text-[13px]"
            :class="picked.includes(a.id) ? 'filter-btn-active' : 'filter-btn-idle'"
            :aria-pressed="picked.includes(a.id)"
            :title="picked.length === 1 && picked[0] === a.id ? 'Pick another agent first: the install needs at least one' : a.name"
            @click="toggleAgent(a.id)"
          >
            {{ a.label }}
          </button>
        </div>
      </div>

      <div role="group" aria-labelledby="live-folder">
        <span id="live-folder" class="label">Folder</span>
        <div class="flex min-h-[42px] items-center">
          <div class="inline-flex rounded-full border border-line p-0.5">
            <button
              v-for="o in SCOPES"
              :key="o.value"
              type="button"
              class="rounded-full px-3 py-1 text-[13px] font-medium transition-colors"
              :class="scope === o.value ? 'bg-on-surface text-background' : 'text-on-surface-variant hover:text-on-surface'"
              :aria-pressed="scope === o.value"
              @click="scope = o.value"
            >
              {{ o.label }}
            </button>
          </div>
        </div>
      </div>

      <button type="submit" class="btn-primary h-[42px] self-end sm:ml-auto" :disabled="!slug">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ status === 'idle' ? 'play_arrow' : 'replay' }}</span>
        {{ status === 'idle' ? 'Run' : 'Run again' }}
      </button>
    </form>

    <!-- The flow (dark in both themes, like the CLI's own live view) -->
    <div class="lf mt-5">
      <header ref="barEl" class="lf-bar">
        <div class="lf-brand">
          <span class="lf-logo"><svg viewBox="0 0 24 24" class="lf-ico" aria-hidden="true"><path :d="LIVE_ICONS.logo" /></svg></span>
          <strong>panha-skills</strong>
          <span class="lf-slash">/</span>
          <span class="lf-brand-sub">Live install</span>
        </div>
        <code class="lf-cmd" :title="command">{{ command }}</code>
        <div class="lf-bar-right">
          <span class="lf-status" :class="`lf-status--${status}`" role="status" aria-live="polite"><i></i>{{ STATUS_TEXT[status] }}</span>
          <span class="lf-timer">{{ elapsed }}</span>
        </div>
      </header>

      <div class="lf-stage">
        <div class="lf-banner" :class="`lf-banner--${status}`">
          <span class="lf-banner-mark" aria-hidden="true">{{ BANNER_MARK[status] }}</span>
          <div class="lf-banner-text">
            <strong>{{ banner.title }}</strong>
            <p>{{ banner.body }}</p>
          </div>
        </div>

        <div ref="canvasEl" class="lf-canvas">
          <svg class="lf-wires" :width="size.w" :height="size.h" aria-hidden="true">
            <defs>
              <linearGradient v-for="w in wires" :id="w.gid" :key="w.key" gradientUnits="userSpaceOnUse" :x1="w.x1" :y1="w.y1" :x2="w.x2" :y2="w.y2">
                <stop offset="0" :stop-color="w.c1" />
                <stop offset="1" :stop-color="w.c2" />
              </linearGradient>
            </defs>
            <g v-for="w in wires" :key="w.key" class="lf-wire" :class="`lf-wire--${w.state}`">
              <path class="lf-wire-glow" :d="w.d" :stroke="`url(#${w.gid})`" />
              <path class="lf-wire-line" :d="w.d" :stroke="`url(#${w.gid})`" />
              <!-- A light runs along the wire: forever while running, once when it turns done. -->
              <circle v-if="w.state === 'running' && !still" r="2.6" class="lf-runner">
                <animateMotion :path="w.d" dur="1.3s" repeatCount="indefinite" />
              </circle>
              <circle v-if="w.pulse && !still" :key="`p${w.pulse}`" r="3.2" class="lf-runner">
                <animateMotion :ref="beginMotion" :path="w.d" dur="0.8s" begin="indefinite" fill="freeze" />
              </circle>
            </g>
          </svg>

          <section v-for="(col, i) in COLUMNS" :key="col.id" class="lf-col" :data-column="col.id" :aria-label="col.label">
            <header class="lf-col-head">
              <h3><span class="lf-col-num">{{ String(i + 1).padStart(2, '0') }}</span> {{ col.label }}</h3>
              <p>{{ col.hint }}</p>
            </header>
            <div class="lf-nodes">
              <article
                v-for="node in byColumn[col.id]"
                :key="node.id"
                :ref="el => setNodeEl(node.id, el)"
                class="lf-node"
                :class="[`lf-node--${node.state}`, { 'lf-node--flash': flashing.has(node.id) }]"
                :data-column="node.column"
                :data-in="ports.in.has(node.id) ? '' : undefined"
                :data-out="ports.out.has(node.id) ? '' : undefined"
                :aria-label="`${node.title}: ${badge(node)}`"
              >
                <span class="lf-port lf-port--in"></span>
                <span class="lf-port lf-port--out"></span>
                <div class="lf-node-head">
                  <span class="lf-node-icon"><svg viewBox="0 0 24 24" class="lf-ico" aria-hidden="true"><path :d="LIVE_ICONS[node.icon]" /></svg></span>
                  <h4 :title="node.title">{{ node.title }}</h4>
                  <span class="lf-badge">{{ badge(node) }}</span>
                  <p v-if="node.subtitle" class="lf-node-sub" :title="node.subtitle">{{ node.subtitle }}</p>
                </div>
                <dl v-if="node.rows.length" class="lf-rows">
                  <div v-for="(row, r) in node.rows.slice(0, 12)" :key="r" class="lf-row" :class="`lf-row--${row.state ?? 'idle'}`">
                    <span class="lf-row-mark" aria-hidden="true">{{ LIVE_ROW_MARK[row.state ?? 'idle'] }}</span>
                    <dt :title="row.label">{{ row.label }}</dt>
                    <dd :title="row.value">{{ row.value }}</dd>
                  </div>
                </dl>
                <p v-if="node.note" class="lf-note">{{ node.note }}</p>
              </article>
            </div>
          </section>
        </div>

        <ul class="lf-legend" aria-label="Legend">
          <li v-for="state in LEGEND" :key="state" class="lf-legend-item" :class="`lf-legend--${state}`"><i></i>{{ LIVE_STATE_LABEL[state] }}</li>
        </ul>
      </div>

      <section class="lf-console" aria-label="Terminal output">
        <header class="lf-console-head">
          <span>Terminal output</span>
          <span class="lf-console-count">{{ lines.length }} {{ lines.length === 1 ? 'line' : 'lines' }}</span>
        </header>
        <ol ref="linesEl" class="lf-lines">
          <li v-for="line in lines" :key="line.id" class="lf-line" :class="`lf-line--${line.level}`">
            <span class="lf-line-mark" aria-hidden="true">{{ LIVE_LOG_MARK[line.level] }}</span>
            <span class="lf-line-text">{{ line.text }}</span>
          </li>
        </ol>
      </section>

      <footer class="lf-foot">A preview in your browser: the checks run on the registry's real files, and nothing is written to your computer.</footer>
    </div>

    <!-- The same install, for real -->
    <div class="mt-5 grid items-center gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <RegistryCommandLine :command="command" />
      <p class="text-sm leading-relaxed text-on-surface-variant">
        Run it in your project to install the skill. <code class="lf-inline-code">--live</code> opens this same view on your
        computer while the CLI writes the files.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from 'vue'
import { AGENTS, agentDirLabel, findAgent, type AgentDefinition, type AgentScope } from '#shared/agents'
import {
  LIVE_COLORS, LIVE_ICONS, LIVE_LOG_MARK, LIVE_PORT_Y, LIVE_ROW_MARK, LIVE_STATE_LABEL,
  edgeKey, installTargets, wirePath,
  type LiveColumn, type LiveEdge, type LiveNode, type LiveRow, type LiveState, type LogLevel,
} from '#shared/liveFlow'
import { DEFAULT_INSTALL_AGENT, panhaAddCommand } from '#shared/registry'
import { checkSkillFile } from '#shared/skillFormat'
import { isSafeSkillPath } from '#shared/skillPath'
import type { SkillDetail, SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

/*
 * The install flow of `npx panha-skills add`, run as a preview on the skills site's home page.
 * The steps are real: the registry index and the skill's files come from this site's API, and
 * SKILL.md goes through the same checks as in the CLI (checkSkillFile, safe paths). What the
 * browser can't do is write to the visitor's computer, so the Install and Agents columns show
 * where the CLI will write ("planned"), and the command to run is under the flow.
 *
 * Downloaded files are only parsed, never run or rendered as HTML: every value is text.
 * Drawn like the CLI's own live view (packages/cli/src/live), from shared/liveFlow.ts.
 */

const props = defineProps<{
  skills: SkillSummary[] | null
  /** The skill picked at first (the featured one). */
  initial?: string | null
}>()

interface FlowNode extends LiveNode {
  /** Shown instead of the state's label ("planned": nothing is written from the browser). */
  badge?: string
}

type Status = 'idle' | 'running' | 'done' | 'failed'

const COLUMNS: { id: LiveColumn; label: string; hint: string }[] = [
  { id: 'source', label: 'Source', hint: 'Your choices, the registry and the files' },
  { id: 'check', label: 'Check', hint: 'Validated before anything is written' },
  { id: 'install', label: 'Install', hint: 'The folders the CLI writes' },
  { id: 'output', label: 'Agents', hint: 'Where each agent finds the skill' },
]
const LEGEND: LiveState[] = ['idle', 'running', 'done', 'skipped', 'failed']
const STATUS_TEXT: Record<Status, string> = { idle: 'Ready', running: 'Running', done: 'Done', failed: 'Stopped' }
const BANNER_MARK: Record<Status, string> = { idle: '›', running: '•', done: '✓', failed: '✕' }
const SCOPES: { value: AgentScope; label: string }[] = [
  { value: 'project', label: 'This project' },
  { value: 'global', label: 'All projects' },
]
const AGENT_CHOICES = AGENTS.map(a => ({ id: a.id, name: a.name, label: a.id === 'universal' ? 'Other (.agents)' : a.name }))

/** Each visible step lasts at least this long, so it can be followed. */
const STEP_MS = 520

const { getSkill, markdownUrl } = useAgentSkills()

/* --------------------------------- Choices --------------------------------- */

const choices = computed(() => (props.skills ?? []).filter(s => s.installable))
const slug = ref('')
watch(
  [choices, () => props.initial],
  ([list]) => {
    if (list.some(s => s.slug === slug.value)) return
    slug.value = (list.find(s => s.slug === props.initial) ?? list[0])?.slug ?? ''
  },
  { immediate: true },
)

const picked = ref<string[]>([DEFAULT_INSTALL_AGENT])
const scope = ref<AgentScope>('project')

const toggleAgent = (id: string) => {
  const on = picked.value.includes(id)
  if (on && picked.value.length === 1) return
  // Kept in the table's order, so the command reads the same whatever the clicks.
  picked.value = AGENTS.map(a => a.id).filter(x => (x === id ? !on : picked.value.includes(x)))
}

const command = computed(() => panhaAddCommand(slug.value || '<skill>', { agents: picked.value, global: scope.value === 'global', live: true }))

/* ---------------------------------- Graph ---------------------------------- */

const nodes = ref<FlowNode[]>([])
const edges = ref<LiveEdge[]>([])
const lines = ref<{ id: number; level: LogLevel; text: string }[]>([])
const flashing = reactive(new Set<string>())
/** Edges that just turned done, for one run of the light (the value restarts it). */
const pulses = reactive(new Map<string, number>())
let lineId = 0
let pulseId = 0

const byColumn = computed(() => {
  const out: Record<LiveColumn, FlowNode[]> = { source: [], check: [], install: [], output: [] }
  for (const n of nodes.value) out[n.column].push(n)
  return out
})

const badge = (node: FlowNode) => (node.state === 'done' && node.badge) || LIVE_STATE_LABEL[node.state]

const setNode = (patch: Partial<FlowNode> & { id: string }) => {
  const i = nodes.value.findIndex(n => n.id === patch.id)
  if (i === -1) {
    nodes.value.push({ column: 'source', icon: 'plan', title: patch.id, state: 'idle', rows: [], ...patch })
    return
  }
  const prev = nodes.value[i]!
  if (patch.state && patch.state !== prev.state && !still.value) {
    flashing.add(patch.id)
    setTimeout(() => flashing.delete(patch.id), 650)
  }
  nodes.value[i] = { ...prev, ...patch }
}

const setEdge = (from: string, to: string, state: LiveState) => {
  const i = edges.value.findIndex(e => e.from === from && e.to === to)
  if (i === -1) {
    edges.value.push({ from, to, state })
    return
  }
  if (edges.value[i]!.state === state) return
  edges.value[i] = { from, to, state }
  if (state === 'done' && !still.value) {
    const key = edgeKey(from, to)
    const id = ++pulseId
    pulses.set(key, id)
    setTimeout(() => { if (pulses.get(key) === id) pulses.delete(key) }, 900)
  }
}

const log = (level: LogLevel, text: string) => {
  lines.value.push({ id: ++lineId, level, text })
  if (lines.value.length > 200) lines.value.splice(0, lines.value.length - 200)
  // Scrolls the panel only, never the page.
  nextTick(() => { if (linesEl.value) linesEl.value.scrollTop = linesEl.value.scrollHeight })
}

/* ---------------------------------- Wires ---------------------------------- */

const canvasEl = ref<HTMLElement | null>(null)
const linesEl = ref<HTMLElement | null>(null)
const barEl = ref<HTMLElement | null>(null)
const nodeEls = new Map<string, HTMLElement>()
const setNodeEl = (id: string, el: unknown) => {
  if (el instanceof HTMLElement) nodeEls.set(id, el)
  else nodeEls.delete(id)
}

const uid = useId()
const size = ref({ w: 0, h: 0 })
const geometry = ref<Record<string, { d: string; x1: number; y1: number; x2: number; y2: number }>>({})

const wires = computed(() =>
  edges.value.flatMap((e, i) => {
    const key = edgeKey(e.from, e.to)
    const g = geometry.value[key]
    if (!g) return []
    const from = nodes.value.find(n => n.id === e.from)?.column ?? 'source'
    const to = nodes.value.find(n => n.id === e.to)?.column ?? 'output'
    return [{ key, gid: `${uid}-wire-${i}`, ...g, state: e.state, pulse: pulses.get(key) ?? 0, c1: LIVE_COLORS[from], c2: LIVE_COLORS[to] }]
  }),
)
const ports = computed(() => ({
  in: new Set(wires.value.map(w => w.key.split('->')[1])),
  out: new Set(wires.value.map(w => w.key.split('->')[0])),
}))

/** Position inside the canvas from offsets, so a card's hover or flash transform doesn't move its wires. */
const offsetIn = (el: HTMLElement, root: HTMLElement) => {
  let x = 0
  let y = 0
  let cur: HTMLElement | null = el
  while (cur && cur !== root) {
    x += cur.offsetLeft
    y += cur.offsetTop
    cur = cur.offsetParent as HTMLElement | null
  }
  return { x, y }
}

const drawWires = () => {
  const canvas = canvasEl.value
  if (!canvas) return
  // Wires join columns side by side; on narrow screens the columns stack and the wires are hidden.
  const sideBySide = getComputedStyle(canvas).getPropertyValue('--lf-wires').trim() === '1'
  const next: typeof geometry.value = {}
  if (sideBySide) {
    for (const e of edges.value) {
      const a = nodeEls.get(e.from)
      const b = nodeEls.get(e.to)
      if (!a || !b || !a.offsetParent || !b.offsetParent) continue
      const pa = offsetIn(a, canvas)
      const pb = offsetIn(b, canvas)
      const x1 = pa.x + a.offsetWidth + 4
      const y1 = pa.y + LIVE_PORT_Y
      const x2 = pb.x - 4
      const y2 = pb.y + LIVE_PORT_Y
      next[edgeKey(e.from, e.to)] = { d: wirePath(x1, y1, x2, y2), x1, y1, x2, y2 }
    }
  }
  size.value = { w: canvas.scrollWidth, h: canvas.scrollHeight }
  geometry.value = next
}

let frame = 0
const scheduleDraw = () => {
  if (frame || !import.meta.client) return
  frame = requestAnimationFrame(() => {
    frame = 0
    drawWires()
  })
}
watch([nodes, edges], () => scheduleDraw(), { deep: true, flush: 'post' })

/** Starts a one-off light (begin="indefinite"); refs are called on every render, so only once per element. */
const begun = new WeakSet<Element>()
const beginMotion = (el: unknown) => {
  if (!(el instanceof Element) || begun.has(el)) return
  begun.add(el)
  ;(el as SVGAnimationElement).beginElement?.()
}

/* ---------------------------------- Status ---------------------------------- */

const status = ref<Status>('idle')
const result = ref<{ title: string; body: string } | null>(null)
const startedAt = ref(0)
const stoppedAt = ref(0)
const now = ref(0)
let ticker: ReturnType<typeof setInterval> | undefined

const elapsed = computed(() => `${(Math.max(0, (stoppedAt.value || now.value) - startedAt.value) / 1000).toFixed(1)} s`)

const banner = computed(() => {
  if (result.value) return result.value
  if (status.value === 'running') return { title: `Installing ${slug.value}`, body: 'Reading the registry and checking the files, as the CLI does in your terminal.' }
  if (!choices.value.length) return { title: 'Loading skills', body: 'The flow starts when the list of skills is in.' }
  return { title: 'Ready', body: 'Pick a skill and your agents, then press Run to watch each step.' }
})

/* --------------------------------- Network --------------------------------- */

interface RegistryResponse {
  repository: { repo: string; branch: string; commit: string | null } | null
  skills: { name: string; version: string; installable: boolean }[]
}

// Fetched once per visit; a failure is forgotten, so "Run again" tries again.
let indexRequest: Promise<RegistryResponse> | null = null
const loadIndex = () =>
  (indexRequest ??= $fetch<RegistryResponse>('/api/registry').catch((e) => {
    indexRequest = null
    throw e
  }))

const skillRequests = new Map<string, Promise<{ detail: SkillDetail; text: string }>>()
const loadSkill = (name: string) => {
  let request = skillRequests.get(name)
  if (!request) {
    request = Promise.all([getSkill(name), $fetch<string>(markdownUrl(name), { responseType: 'text' })]).then(([detail, text]) => {
      if (typeof text !== 'string' || !detail || !Array.isArray(detail.files)) throw new Error('unexpected answer')
      return { detail, text }
    })
    request.catch(() => skillRequests.delete(name))
    skillRequests.set(name, request)
  }
  return request
}

const problem = (e: unknown) => {
  const code = (e as { statusCode?: number; status?: number } | null)?.statusCode ?? (e as { status?: number } | null)?.status
  if (code === 429) return 'Too many requests: wait a minute, then run it again.'
  if (code === 404) return 'Not found in the registry.'
  if (code) return `The registry answered ${code}. Try again in a moment.`
  return 'The registry could not be reached. Check your connection and run it again.'
}

/* ----------------------------------- Run ----------------------------------- */

const still = ref(false)
let mounted = false
let runId = 0
class Cancelled extends Error {}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

const chosenAgents = () => picked.value.map(id => findAgent(id)).filter((a): a is AgentDefinition => !!a)

/** Every node and edge for the current choices, still queued. */
const layout = () => {
  const name = slug.value || 'skill'
  const agents = chosenAgents()
  const sc = scope.value
  nodes.value = []
  edges.value = []
  nodeEls.clear()
  flashing.clear()
  pulses.clear()
  setNode({
    id: 'plan', column: 'source', icon: 'plan', title: 'Plan', subtitle: 'skill, folder, agents', state: 'idle',
    rows: [
      { label: 'Skill', value: name },
      { label: 'Where', value: sc === 'project' ? 'this project' : 'every project' },
      { label: 'Agents', value: agents.map(a => a.name).join(', ') },
    ],
  })
  setNode({ id: 'index', column: 'source', icon: 'index', title: 'Registry index', subtitle: '/api/registry', state: 'idle', rows: [] })
  setNode({ id: 'files', column: 'source', icon: 'archive', title: 'Skill files', subtitle: `/api/skills/${name}`, state: 'idle', rows: [] })
  setNode({ id: 'check', column: 'check', icon: 'check', title: name, subtitle: 'SKILL.md · files · paths', state: 'idle', rows: [] })
  setNode({ id: 'install', column: 'install', icon: 'install', title: name, subtitle: 'temp folder, then rename', state: 'idle', rows: [] })
  for (const a of agents) setNode({ id: `agent:${a.id}`, column: 'output', icon: 'agent', title: a.name, subtitle: agentDirLabel(a, sc), state: 'idle', rows: [] })
  setNode({ id: 'lock', column: 'output', icon: 'lock', title: 'Lockfile', subtitle: sc === 'project' ? 'panha-skills.lock.json' : '~/.panha-skills/lock.json', state: 'idle', rows: [] })
  setEdge('index', 'check', 'idle')
  setEdge('files', 'check', 'idle')
  setEdge('check', 'install', 'idle')
  for (const a of agents) setEdge('install', `agent:${a.id}`, 'idle')
  setEdge('install', 'lock', 'idle')
}

const stopTicker = () => {
  if (ticker) clearInterval(ticker)
  ticker = undefined
}

const finish = (ok: boolean, title: string, body: string) => {
  stopTicker()
  stoppedAt.value = Date.now()
  status.value = ok ? 'done' : 'failed'
  result.value = { title, body }
}

/** `at` failed: it turns red with the reason, and everything after it is skipped. */
const fail = (at: string, why: string, title: string) => {
  setNode({ id: at, state: 'failed', note: why })
  for (const e of edges.value) if (e.state !== 'done') setEdge(e.from, e.to, e.from === at || e.to === at ? 'failed' : 'skipped')
  for (const n of nodes.value) if (n.state === 'idle' || n.state === 'running') setNode({ id: n.id, state: 'skipped' })
  log('error', why)
  finish(false, title, why)
}

const run = async () => {
  if (!slug.value) return
  const id = ++runId
  const name = slug.value
  const sc = scope.value
  const agents = chosenAgents()
  const targets = installTargets(agents, sc, name)

  /** Waits for the work and for the step's minimum time; a newer run (or leaving the page) ends this one. */
  const step = async <T,>(work: Promise<T> | T, ms = STEP_MS): Promise<T> => {
    const [value] = await Promise.all([work, new Promise(r => setTimeout(r, still.value ? 0 : ms))])
    if (id !== runId || !mounted) throw new Cancelled()
    return value as T
  }

  layout()
  lines.value = []
  result.value = null
  status.value = 'running'
  startedAt.value = Date.now()
  stoppedAt.value = 0
  now.value = startedAt.value
  stopTicker()
  ticker = setInterval(() => { now.value = Date.now() }, 100)
  log('plain', `$ ${command.value}`)

  try {
    // 01 Source: the plan, the registry index, the skill's files.
    setNode({ id: 'plan', state: 'running' })
    await step(null, 300)
    setNode({ id: 'plan', state: 'done', rows: nodes.value.find(n => n.id === 'plan')!.rows.map(r => ({ ...r, state: 'done' as const })) })

    setNode({ id: 'index', state: 'running', rows: [{ label: 'GET', value: '/api/registry' }] })
    setEdge('index', 'check', 'running')
    log('step', 'Reading the registry index…')
    let index: RegistryResponse
    try {
      index = await step(loadIndex())
    } catch (e) {
      if (e instanceof Cancelled) throw e
      return fail('index', problem(e), 'The registry could not be read')
    }
    const repo = index.repository
    const entry = index.skills.find(s => s.name === name)
    setNode({
      id: 'index',
      subtitle: repo ? `${repo.repo}@${repo.branch}` : '/api/registry',
      rows: [
        { label: 'Commit', value: repo?.commit ? repo.commit.slice(0, 7) : 'unknown', state: repo?.commit ? 'done' : 'skipped' },
        { label: 'Skills', value: String(index.skills.length), state: 'done' },
      ],
    })
    if (!repo || !entry?.installable) {
      return fail('index', `${name} is not in the GitHub repository, so the CLI can't install it. Copy it from its page instead.`, `${name} can't be installed with the CLI`)
    }
    setNode({ id: 'index', state: 'done' })
    setEdge('index', 'check', 'done')
    log('success', `${repo.repo}@${repo.branch}${repo.commit ? ` · ${repo.commit.slice(0, 7)}` : ''} · ${plural(index.skills.length, 'skill')}`)

    setNode({ id: 'files', state: 'running', rows: [{ label: 'GET', value: `${name}.md` }] })
    setEdge('files', 'check', 'running')
    log('step', `Downloading ${name} from ${repo.repo}@${repo.branch}…`)
    let detail: SkillDetail
    let text: string
    try {
      ({ detail, text } = await step(loadSkill(name)))
    } catch (e) {
      if (e instanceof Cancelled) throw e
      return fail('files', problem(e), `${name} could not be downloaded`)
    }
    const total = detail.files.reduce((n, f) => n + (Number(f.size) || 0), 0)
    const bytes = new TextEncoder().encode(text).length
    setNode({
      id: 'files',
      state: 'done',
      subtitle: `v${detail.version} · ${plural(detail.files.length, 'file')}`,
      rows: [
        { label: 'Files', value: String(detail.files.length), state: 'done' },
        { label: 'Size', value: formatBytes(total || bytes), state: 'done' },
        { label: 'SKILL.md', value: `${text.split('\n').length} lines`, state: 'done' },
      ],
    })
    setEdge('files', 'check', 'done')
    log('info', `${detail.title} v${detail.version} · ${plural(detail.files.length, 'file')} · ${formatBytes(total || bytes)}`)

    // 02 Check: the same checks as the CLI, before anything is written.
    setNode({ id: 'check', state: 'running' })
    log('step', 'Checking SKILL.md and the file paths…')
    const check = checkSkillFile(text, name)
    const unsafe = detail.files.map(f => f.path).filter(p => !isSafeSkillPath(p))
    const scripts = detail.files.filter(f => f.script).length
    await step(null)
    const version = check.parsed.meta.version ?? entry.version
    const rows: LiveRow[] = [
      { label: 'SKILL.md', value: check.errors.length ? plural(check.errors.length, 'problem') : 'valid', state: check.errors.length ? 'failed' : 'done' },
      { label: 'Size', value: formatBytes(bytes), state: 'done' },
      { label: 'Index', value: `v${entry.version}`, state: entry.version === version ? 'done' : 'skipped' },
      { label: 'Paths', value: unsafe.length ? `${unsafe.length} unsafe` : 'all safe', state: unsafe.length ? 'failed' : 'done' },
      { label: 'Warnings', value: check.warnings.length ? String(check.warnings.length) : 'none', state: check.warnings.length ? 'skipped' : 'done' },
      { label: 'Scripts', value: scripts ? `${scripts}, never run` : 'none', state: scripts ? 'skipped' : 'done' },
    ]
    setNode({ id: 'check', subtitle: `v${version} · ${plural(detail.files.length, 'file')}`, rows })
    if (check.errors.length || unsafe.length) {
      const why = check.errors[0] ?? `Unsafe file path: ${unsafe[0]}`
      return fail('check', why, `${name} did not pass the check`)
    }
    for (const w of check.warnings.slice(0, 3)) log('warn', w)
    if (scripts) log('warn', `${plural(scripts, 'script')} in the skill: installed as plain files and never run. Read them before you run them.`)
    setNode({ id: 'check', state: 'done' })
    log('success', `SKILL.md is valid: name, description and version ${version}`)

    // 03 Install: the folders the CLI writes (a temp folder first, then renamed into place).
    setEdge('check', 'install', 'running')
    setNode({ id: 'install', state: 'running' })
    await step(null)
    setEdge('check', 'install', 'done')
    setNode({
      id: 'install',
      state: 'done',
      badge: 'planned',
      subtitle: `v${version} · ${plural(detail.files.length, 'file')}`,
      rows: targets.map(t => ({ label: t.folder.slice(0, t.folder.lastIndexOf('/')), value: 'to write', state: 'done' as const })),
      note: 'The CLI keeps a copy you changed, unless you pass --force.',
    })
    for (const t of targets) log('info', `Will write ${t.folder} (${t.agents.join(', ')})`)

    // 04 Agents: each agent's folder, then the lockfile.
    for (const a of agents) {
      setEdge('install', `agent:${a.id}`, 'running')
      setNode({ id: `agent:${a.id}`, state: 'running' })
      await step(null, STEP_MS / 2)
      setEdge('install', `agent:${a.id}`, 'done')
      setNode({
        id: `agent:${a.id}`,
        state: 'done',
        badge: 'planned',
        rows: [
          { label: name, value: `v${version}`, state: 'done' },
          { label: 'Loads it', value: 'new session', state: 'done' },
          ...(a.id === 'claude-code' ? [{ label: 'Listed by', value: '/skills', state: 'done' as const }] : []),
        ],
      })
    }
    setEdge('install', 'lock', 'running')
    setNode({ id: 'lock', state: 'running' })
    await step(null, STEP_MS / 2)
    setEdge('install', 'lock', 'done')
    setNode({ id: 'lock', state: 'done', badge: 'planned', rows: [{ label: name, value: `v${version}`, state: 'done' }] })

    const who = agents.length === 1 ? agents[0]!.name : plural(agents.length, 'agent')
    log('success', `Ready: ${name} v${version} for ${who}. Run the command in your project to install it.`)
    finish(true, 'Install preview finished', `${name} v${version} passed every check. The CLI would write ${plural(targets.length, 'folder')} for ${who}. Run the command below in your project to install it, then start a new agent session.`)
  } catch (e) {
    if (e instanceof Cancelled) return
    fail(nodes.value.find(n => n.state === 'running')?.id ?? 'plan', 'Something went wrong in the preview. Run it again.', 'The preview stopped')
  }
}

/* -------------------------------- Lifecycle -------------------------------- */

// A new choice redraws the flow; after a run, it runs again by itself.
let rerun: ReturnType<typeof setTimeout> | undefined
watch([slug, picked, scope], () => {
  if (!mounted) return
  if (status.value === 'idle') return layout()
  clearTimeout(rerun)
  rerun = setTimeout(() => run(), 350)
})

let observer: IntersectionObserver | null = null
let resize: ResizeObserver | null = null
let seen = false
const autoStart = () => {
  if (seen && status.value === 'idle' && slug.value) run()
}
watch(slug, () => autoStart())

onMounted(() => {
  mounted = true
  still.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  layout()
  if (canvasEl.value) {
    resize = new ResizeObserver(scheduleDraw)
    resize.observe(canvasEl.value)
  }
  // Runs once by itself the first time the top of the flow (its title bar, a small box, so this
  // works on phones too, where the flow is taller than the screen) is well into view.
  observer = new IntersectionObserver((entries) => {
    if (!entries.some(e => e.isIntersecting)) return
    seen = true
    observer?.disconnect()
    observer = null
    autoStart()
  }, { threshold: 1, rootMargin: '0px 0px -15% 0px' })
  if (barEl.value) observer.observe(barEl.value)
})

onBeforeUnmount(() => {
  mounted = false
  runId++
  stopTicker()
  clearTimeout(rerun)
  if (frame) cancelAnimationFrame(frame)
  observer?.disconnect()
  resize?.disconnect()
})
</script>

<style scoped>
/* Ported from the CLI's live view (packages/cli/src/live/style.css): dark canvas, one colour
   per column, the same states. Colours match LIVE_COLORS in shared/liveFlow.ts. */
.lf {
  --bg: #07090d;
  --surface: #0c1017;
  --line: rgba(255, 255, 255, 0.08);
  --text: #e6e9ef;
  --muted: #8b93a3;
  --dim: #5d6574;
  --c-source: #22d3ee;
  --c-check: #4ade80;
  --c-install: #fbbf24;
  --c-output: #a78bfa;
  --c-wait: #e879f9;
  --c-fail: #f87171;
  --c-skip: #94a3b8;
  --mono: ui-monospace, "SFMono-Regular", "Cascadia Mono", Menlo, Consolas, "Liberation Mono", monospace;
  overflow: hidden;
  border-radius: 20px;
  background: var(--bg);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 24px 60px -30px rgba(15, 23, 42, 0.55);
  color: var(--text);
  font-size: 14px;
  line-height: 1.45;
  color-scheme: dark;
}
.lf code, .lf-node-sub, .lf-rows, .lf-lines, .lf-timer { font-family: var(--mono); font-variant-ligatures: none; }

/* ---------------------------------- Top bar ---------------------------------- */

.lf-bar { display: flex; align-items: center; gap: 16px; padding: 10px 18px; border-bottom: 1px solid var(--line); background: rgba(9, 12, 17, 0.92); }
.lf-brand { display: flex; flex: none; align-items: center; gap: 8px; white-space: nowrap; }
.lf-brand strong { font-weight: 600; letter-spacing: -0.01em; }
.lf-slash { color: var(--dim); }
.lf-brand-sub { color: var(--muted); }
.lf-logo {
  display: grid; place-items: center; width: 28px; height: 28px;
  border: 1px solid var(--line); border-radius: 8px;
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.16), rgba(167, 139, 250, 0.16));
  color: var(--c-source);
}
.lf-logo .lf-ico { width: 17px; height: 17px; }
.lf-cmd {
  flex: 0 1 auto; min-width: 0; overflow: hidden; padding: 5px 10px;
  border: 1px solid var(--line); border-radius: 8px; background: rgba(255, 255, 255, 0.035);
  color: #cbd5e1; font-size: 12.5px; text-overflow: ellipsis; white-space: nowrap;
}
.lf-cmd::before { content: "$ "; color: var(--c-source); }
.lf-bar-right { display: flex; flex: none; align-items: center; gap: 12px; margin-left: auto; color: var(--muted); font-size: 12.5px; white-space: nowrap; }
.lf-timer { min-width: 4.5em; text-align: right; font-variant-numeric: tabular-nums; }

.lf-status { display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border: 1px solid currentColor; border-radius: 999px; font-size: 12px; font-weight: 600; }
.lf-status i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
.lf-status--idle { color: var(--muted); border-color: var(--line); }
.lf-status--running { color: var(--c-source); }
.lf-status--running i { animation: lf-blink 1.1s ease-in-out infinite; }
.lf-status--done { color: var(--c-check); }
.lf-status--failed { color: var(--c-fail); }

/* ----------------------------------- Stage ----------------------------------- */

.lf-stage {
  position: relative;
  background:
    radial-gradient(ellipse 70% 50% at 50% 0%, rgba(34, 211, 238, 0.07), transparent 70%),
    linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px) 0 0 / 28px 28px,
    var(--bg);
}

.lf-banner {
  display: flex; align-items: flex-start; gap: 12px; margin: 18px 24px 0; padding: 12px 16px;
  border: 1px solid var(--line); border-radius: 14px; background: rgba(12, 16, 23, 0.9);
  transition: border-color 0.3s, box-shadow 0.3s;
}
.lf-banner-mark { display: grid; flex: none; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: rgba(148, 163, 184, 0.12); color: var(--muted); font-weight: 700; }
.lf-banner-text strong { display: block; font-size: 14px; }
.lf-banner-text p { margin: 2px 0 0; color: var(--muted); font-size: 13px; }
.lf-banner--running { border-color: rgba(34, 211, 238, 0.35); }
.lf-banner--running .lf-banner-mark { background: rgba(34, 211, 238, 0.15); color: var(--c-source); animation: lf-blink 1.1s ease-in-out infinite; }
.lf-banner--done { border-color: rgba(74, 222, 128, 0.4); box-shadow: 0 0 30px rgba(74, 222, 128, 0.08); }
.lf-banner--done .lf-banner-mark { background: rgba(74, 222, 128, 0.15); color: var(--c-check); }
.lf-banner--failed { border-color: rgba(248, 113, 113, 0.45); box-shadow: 0 0 30px rgba(248, 113, 113, 0.08); }
.lf-banner--failed .lf-banner-mark { background: rgba(248, 113, 113, 0.15); color: var(--c-fail); }

/* One column under 640px, two up to 1200px (no wires), four side by side with wires. */
.lf-canvas {
  --lf-wires: 0;
  position: relative; isolation: isolate;
  display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 16px;
  padding: 18px;
}
@media (min-width: 640px) {
  .lf-canvas { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 20px 24px 24px; }
}
@media (min-width: 1200px) {
  .lf-canvas { --lf-wires: 1; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(36px, 3.4vw, 56px); padding: 20px 20px 24px; }
}
.lf-wires { position: absolute; top: 0; left: 0; z-index: 1; overflow: visible; pointer-events: none; }

.lf-col { --col: var(--c-source); position: relative; min-height: 200px; padding: 14px 14px 16px; border: 1px solid var(--line); border-radius: 18px; background: rgba(255, 255, 255, 0.018); }
.lf-col[data-column="check"] { --col: var(--c-check); }
.lf-col[data-column="install"] { --col: var(--c-install); }
.lf-col[data-column="output"] { --col: var(--c-output); }
.lf-col-head h3 { margin: 0; color: var(--text); font-size: 11.5px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
.lf-col-num { color: var(--col); font-family: var(--mono); letter-spacing: 0; }
.lf-col-head p { margin: 3px 0 0; color: var(--dim); font-size: 12px; }
.lf-nodes { display: grid; gap: 14px; margin-top: 14px; }

/* ----------------------------------- Nodes ----------------------------------- */

.lf-node {
  --col: var(--c-source);
  position: relative; z-index: 2; padding: 11px 12px 12px;
  border: 1px solid var(--line); border-radius: 14px; background: var(--surface);
  transition: border-color 0.3s, box-shadow 0.3s, opacity 0.3s, transform 0.3s;
}
.lf-node[data-column="check"] { --col: var(--c-check); }
.lf-node[data-column="install"] { --col: var(--c-install); }
.lf-node[data-column="output"] { --col: var(--c-output); }
/* A state colour beats the column colour (same specificity, and later). */
.lf-node.lf-node--waiting { --col: var(--c-wait); }
.lf-node.lf-node--failed { --col: var(--c-fail); }
.lf-node.lf-node--skipped { --col: var(--c-skip); }

.lf-node--idle { opacity: 0.5; }
.lf-node--running { border-color: color-mix(in srgb, var(--col) 70%, transparent); animation: lf-pulse 1.5s ease-in-out infinite; }
.lf-node--done {
  border-color: color-mix(in srgb, var(--col) 55%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--col) 15%, transparent), 0 0 22px color-mix(in srgb, var(--col) 14%, transparent);
}
.lf-node--failed {
  border-color: color-mix(in srgb, var(--col) 70%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--col) 20%, transparent), 0 0 24px color-mix(in srgb, var(--col) 18%, transparent);
}
.lf-node--skipped { border-style: dashed; border-color: rgba(148, 163, 184, 0.35); }
.lf-node--flash { transform: translateY(-1px) scale(1.01); }

.lf-port { position: absolute; top: 20px; width: 10px; height: 10px; border: 2px solid var(--col); border-radius: 50%; background: var(--bg); transition: border-color 0.3s, box-shadow 0.3s; }
.lf-port--in { left: -6px; }
.lf-port--out { right: -6px; }
.lf-node:not([data-in]) .lf-port--in, .lf-node:not([data-out]) .lf-port--out { display: none; }
.lf-node--idle .lf-port { border-color: rgba(148, 163, 184, 0.35); }
.lf-node--running .lf-port, .lf-node--done .lf-port { box-shadow: 0 0 8px var(--col); }

/* Icon | title | badge, with the subtitle under title and badge. */
.lf-node-head { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 10px; }
.lf-node-icon {
  display: grid; grid-column: 1; grid-row: 1 / span 2; place-items: center; width: 32px; height: 32px;
  border: 1px solid color-mix(in srgb, var(--col) 35%, transparent); border-radius: 9px;
  background: color-mix(in srgb, var(--col) 12%, transparent); color: var(--col);
}
.lf-node--idle .lf-node-icon { border-color: var(--line); background: rgba(255, 255, 255, 0.03); color: var(--muted); }
/* Long skill names wrap (at their hyphens) onto a second line instead of being cut. */
.lf-node h4 {
  display: -webkit-box; grid-column: 2; grid-row: 1; margin: 0; overflow: hidden;
  color: var(--text); font-size: 13.5px; font-weight: 600; line-height: 1.3;
  overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
}
.lf-badge {
  grid-column: 3; grid-row: 1; padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--col) 40%, transparent); border-radius: 999px;
  color: var(--col); font-size: 10px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap;
}
.lf-node--idle .lf-badge { border-color: var(--line); color: var(--dim); }
.lf-node-sub {
  display: -webkit-box; grid-column: 2 / span 2; grid-row: 2; margin: 1px 0 0; overflow: hidden;
  color: var(--muted); font-size: 11.5px; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
}

.lf-ico { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }

.lf-rows { display: grid; gap: 3px; margin: 10px 0 0; padding-top: 9px; border-top: 1px solid var(--line); font-size: 11.5px; }
.lf-row { display: grid; grid-template-columns: 12px minmax(6.5ch, 1fr) minmax(0, max-content); align-items: baseline; gap: 6px; }
.lf-row dt { overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.lf-row dd { max-width: 13em; margin: 0; overflow: hidden; color: var(--text); text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.lf-row-mark { color: var(--dim); text-align: center; }
.lf-row--done .lf-row-mark { color: var(--c-check); }
.lf-row--failed .lf-row-mark, .lf-row--failed dd { color: var(--c-fail); }
.lf-row--skipped .lf-row-mark { color: var(--c-skip); }
.lf-row--skipped dd { color: #cbd5e1; }

.lf-note { margin: 10px 0 0; padding: 7px 9px; border-radius: 8px; background: color-mix(in srgb, var(--col) 11%, transparent); color: color-mix(in srgb, var(--col) 75%, white); font-size: 12px; }

/* ----------------------------------- Wires ----------------------------------- */

.lf-wire-line, .lf-wire-glow { fill: none; stroke-linecap: round; transition: stroke 0.3s, opacity 0.3s; }
.lf-wire-line { stroke-width: 2; }
.lf-wire-glow { stroke-width: 8; opacity: 0; }
.lf-wire--idle .lf-wire-line { stroke: rgba(148, 163, 184, 0.16); stroke-dasharray: 2 6; }
.lf-wire--running .lf-wire-line { stroke-dasharray: 7 9; animation: lf-flow 0.7s linear infinite; }
.lf-wire--running .lf-wire-glow { opacity: 0.22; }
.lf-wire--done .lf-wire-glow { opacity: 0.13; }
.lf-wire--skipped .lf-wire-line { stroke: rgba(148, 163, 184, 0.38); stroke-dasharray: 4 6; }
.lf-wire--failed .lf-wire-line { stroke: var(--c-fail); }
.lf-wire--failed .lf-wire-glow { stroke: var(--c-fail); opacity: 0.16; }
.lf-runner { fill: #fff; filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)); }

/* ----------------------------------- Legend ---------------------------------- */

.lf-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 0; padding: 0 24px 18px; color: var(--muted); font-size: 12px; list-style: none; }
.lf-legend-item { display: inline-flex; align-items: center; gap: 6px; }
.lf-legend-item i { width: 9px; height: 9px; border: 2px solid; border-radius: 50%; }
.lf-legend--idle i { border-color: rgba(148, 163, 184, 0.35); }
.lf-legend--running i { border-color: var(--c-source); box-shadow: 0 0 6px var(--c-source); }
.lf-legend--done i { border-color: var(--c-check); background: var(--c-check); }
.lf-legend--skipped i { border-color: var(--c-skip); border-style: dashed; }
.lf-legend--failed i { border-color: var(--c-fail); background: var(--c-fail); }

/* ---------------------------------- Console ---------------------------------- */

.lf-console { display: grid; grid-template-rows: auto minmax(0, 1fr); height: 168px; border-top: 1px solid var(--line); background: #05070a; }
.lf-console-head { display: flex; justify-content: space-between; padding: 7px 18px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 11px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; }
.lf-console-count { font-weight: 400; letter-spacing: 0; text-transform: none; }
.lf-lines { margin: 0; padding: 8px 18px 10px; overflow: auto; font-size: 12.5px; list-style: none; }
.lf-line { display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 6px; animation: lf-rise 0.25s ease-out; }
.lf-line-text { white-space: pre-wrap; word-break: break-word; }
.lf-line-mark { color: var(--dim); }
.lf-line--info .lf-line-mark { color: var(--c-source); }
.lf-line--step .lf-line-mark { color: #60a5fa; }
.lf-line--success .lf-line-mark { color: var(--c-check); }
.lf-line--warn .lf-line-mark, .lf-line--warn .lf-line-text { color: #fcd34d; }
.lf-line--error .lf-line-mark, .lf-line--error .lf-line-text { color: var(--c-fail); }
.lf-line--plain .lf-line-text { color: var(--muted); }

.lf-foot { padding: 7px 18px; border-top: 1px solid var(--line); color: var(--dim); font-size: 11.5px; }

.lf-inline-code { @apply rounded bg-surface px-1 py-0.5 font-mono text-[12px] text-on-surface ring-1 ring-line; }

/* --------------------------------- Animation --------------------------------- */

@keyframes lf-pulse {
  0%, 100% { box-shadow: 0 0 0 1px color-mix(in srgb, var(--col) 25%, transparent), 0 0 12px color-mix(in srgb, var(--col) 18%, transparent); }
  50% { box-shadow: 0 0 0 1px color-mix(in srgb, var(--col) 55%, transparent), 0 0 28px color-mix(in srgb, var(--col) 38%, transparent); }
}
@keyframes lf-flow { to { stroke-dashoffset: -16; } }
@keyframes lf-blink { 50% { opacity: 0.3; } }
@keyframes lf-rise { from { opacity: 0; transform: translateY(4px); } }

@media (max-width: 767px) {
  .lf-cmd, .lf-brand-sub, .lf-slash { display: none; }
  .lf-banner { margin: 14px 18px 0; }
  .lf-legend { padding: 0 18px 16px; }
}
@media (max-width: 1199px) {
  .lf-wires, .lf-port { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .lf *, .lf *::before, .lf *::after { animation: none !important; transition: none !important; }
}
</style>
