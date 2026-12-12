import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { folderEntries, makeTarGz, type TarInput } from '../../../tests/helpers/tar'
import type { Env } from '../src/agents'
import { panhaAddCommand } from '#shared/registry'
import { parseArgs } from '../src/args'
import { main } from '../src/index'
import type { LiveNode } from '../src/live/events'
import { readEvents } from './sse'
import { readLock, writeLock } from '../src/lockfile'
import { resolveSource } from '../src/services/github'
import { removeSkillFolder, writeSkillFolder } from '../src/services/installer'

const SKILLS_REPO = fileURLToPath(new URL('../../nhebpanha-skills', import.meta.url))
const REPO = 'panhanheb/myskill'
const COMMIT = 'c'.repeat(40)
const enc = new TextEncoder()
/** flutter-development's current version and the next one, read from its SKILL.md (releases don't break the tests). */
const FLUTTER_VERSION = readFileSync(join(SKILLS_REPO, 'skills', 'flutter-development', 'SKILL.md'), 'utf8').match(/version: "(\d+)\.(\d+)\.(\d+)"/)!
const FLUTTER = FLUTTER_VERSION.slice(1, 4).join('.')
const FLUTTER_NEXT = `${FLUTTER_VERSION[1]}.${Number(FLUTTER_VERSION[2]) + 1}.0`
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/* --------------------------------- Fake GitHub --------------------------------- */

interface FakeRepo {
  index: string | null
  archive: Uint8Array
}

let repos: Record<string, FakeRepo> = {}
let requests: { url: string; body?: string }[] = []

const realRepo = (): FakeRepo => ({
  index: readFileSync(join(SKILLS_REPO, 'registry', 'skills.json'), 'utf8'),
  archive: makeTarGz(folderEntries(SKILLS_REPO, 'myskill-main'), COMMIT),
})

const fakeFetch = async (input: string | URL, init?: RequestInit) => {
  const url = String(input)
  requests.push({ url, body: typeof init?.body === 'string' ? init.body : undefined })
  let m = url.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/main\/(.+)$/)
  if (m) {
    const repo = repos[m[1]!]
    if (!repo) return new Response('404', { status: 404 })
    if (m[2] === 'registry/skills.json') return repo.index === null ? new Response('404', { status: 404 }) : new Response(repo.index)
    return new Response('404', { status: 404 })
  }
  m = url.match(/^https:\/\/codeload\.github\.com\/([^/]+\/[^/]+)\/tar\.gz\/main$/)
  if (m) {
    const repo = repos[m[1]!]
    return repo ? new Response(repo.archive) : new Response('404', { status: 404 })
  }
  if (url.endsWith('/api/telemetry/install')) return new Response(null, { status: 202 })
  throw new Error(`unexpected fetch ${url}`)
}

/* ---------------------------------- Harness ---------------------------------- */

let root: string
let env: Env
let output: string

const run = async (...argv: string[]) => {
  output = ''
  return main(argv, env)
}

const project = (...p: string[]) => join(env.cwd, ...p)
const read = (...p: string[]) => readFileSync(project(...p), 'utf8')

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'panha-skills-test-'))
  env = { cwd: join(root, 'project'), home: join(root, 'home'), env: {} }
  mkdirSync(env.cwd)
  mkdirSync(env.home)
  repos = { [REPO]: realRepo() }
  requests = []
  vi.stubGlobal('fetch', vi.fn(fakeFetch))
  const capture = (...args: unknown[]) => { output += `${args.join(' ')}\n` }
  vi.spyOn(console, 'log').mockImplementation(capture)
  vi.spyOn(console, 'warn').mockImplementation(capture)
  vi.spyOn(console, 'error').mockImplementation(capture)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  rmSync(root, { recursive: true, force: true })
})

/* ----------------------------------- Tests ----------------------------------- */

describe('parseArgs', () => {
  it('parses commands, names and flags', () => {
    const { command, positionals, flags } = parseArgs(['add', 'a', '-gy', '--agent=claude-code,cursor', '-a', 'codex', '--skill', 'b', '--no-telemetry'])
    expect(command).toBe('add')
    expect(positionals).toEqual(['a'])
    expect(flags).toMatchObject({ global: true, yes: true, agent: ['claude-code', 'cursor', 'codex'], skill: ['b'], telemetry: false, live: false })
    expect(parseArgs(['add', 'a', '--live']).flags.live).toBe(true)
  })
  it('reads back the command the home page\'s live preview shows', () => {
    const shown = panhaAddCommand('nuxt-development', { agents: ['claude-code', 'cursor'], global: true, live: true })
    const { command, positionals, flags } = parseArgs(shown.split(' ').slice(2))
    expect(command).toBe('add')
    expect(positionals).toEqual(['nuxt-development'])
    expect(flags).toMatchObject({ agent: ['claude-code', 'cursor'], global: true, live: true })
  })
  it('rejects unknown and incomplete flags', () => {
    expect(() => parseArgs(['add', '--frobnicate'])).toThrow(/Unknown option/)
    expect(() => parseArgs(['add', '--repo'])).toThrow(/needs a value/)
    expect(() => parseArgs(['add', '-z'])).toThrow(/Unknown option/)
    expect(() => parseArgs(['add', '--yes=maybe'])).toThrow(/doesn't take a value/)
  })
  it('stops at --', () => {
    expect(parseArgs(['search', '--', '--json']).positionals).toEqual(['--json'])
  })
})

describe('resolveSource', () => {
  it('accepts owner/name and GitHub URLs', () => {
    expect(resolveSource({}, {}).repo).toBe(REPO)
    expect(resolveSource({ repo: 'https://github.com/a/b.git' }, {}).repo).toBe('a/b')
    expect(resolveSource({ repo: 'github.com/a/b/' }, {}).repo).toBe('a/b')
    expect(resolveSource({}, { PANHA_SKILLS_REPO: 'x/y', PANHA_SKILLS_REF: 'v1' })).toEqual({ repo: 'x/y', ref: 'v1', official: false })
  })
  it('rejects anything else', () => {
    expect(() => resolveSource({ repo: '../etc' }, {})).toThrow()
    expect(() => resolveSource({ repo: 'a/b', ref: '../../x' }, {})).toThrow()
  })
})

describe('installer', () => {
  it('writes inside the skills folder only', async () => {
    const dir = project('.claude', 'skills')
    await expect(writeSkillFolder(dir, join(dir, 'x'), [{ path: '../escape.md', data: enc.encode('x') }])).rejects.toThrow(/Refusing/)
    await expect(writeSkillFolder(dir, join(root, 'elsewhere'), [{ path: 'SKILL.md', data: enc.encode('x') }])).rejects.toThrow(/outside/)
    expect(existsSync(project('.claude', 'escape.md'))).toBe(false)
    expect(existsSync(join(root, 'elsewhere'))).toBe(false)
  })
  it('only deletes skill folders', async () => {
    const dir = project('.claude', 'skills')
    mkdirSync(join(dir, 'not-a-skill'), { recursive: true })
    await expect(removeSkillFolder(dir, join(dir, 'not-a-skill'))).rejects.toThrow(/no SKILL\.md/)
    await expect(removeSkillFolder(dir, dir)).rejects.toThrow(/not a skill folder/)
    await expect(removeSkillFolder(dir, env.cwd)).rejects.toThrow()
    expect(existsSync(join(dir, 'not-a-skill'))).toBe(true)
  })
})

describe('lockfile', () => {
  it('drops entries that do not validate', async () => {
    writeFileSync(project('panha-skills.lock.json'), JSON.stringify({
      lockfileVersion: 1,
      skills: {
        'good-one': { version: '1.0.0', repo: REPO, ref: 'main', commit: null, installedAt: '', updatedAt: '', agents: { 'claude-code': '.claude/skills/good-one' }, files: { 'SKILL.md': 'a'.repeat(64) } },
        '../evil': { version: '1.0.0', repo: REPO, ref: 'main', agents: {}, files: {} },
        'bad-agent': { version: '1.0.0', repo: REPO, ref: 'main', agents: { 'rm -rf': 'x' }, files: {} },
        'bad-repo': { version: '1.0.0', repo: 'not a repo', ref: 'main', agents: {}, files: {} },
      },
    }))
    expect(Object.keys((await readLock('project', env)).skills)).toEqual(['good-one'])
  })
})

describe('panha-skills (end to end, GitHub mocked)', () => {
  it('adds skills for several agents and records them', async () => {
    expect(await run('add', 'flutter-development', 'nuxt-development', '--agent', 'claude-code,codex,universal', '--yes', '--no-telemetry')).toBe(0)
    expect(read('.claude', 'skills', 'flutter-development', 'SKILL.md')).toMatch(/^---\nname: flutter-development/)
    expect(existsSync(project('.claude', 'skills', 'flutter-development', 'references', 'architecture.md'))).toBe(true)
    expect(existsSync(project('.agents', 'skills', 'nuxt-development', 'SKILL.md'))).toBe(true)

    const lock = await readLock('project', env)
    expect(Object.keys(lock.skills)).toEqual(['flutter-development', 'nuxt-development'])
    expect(lock.skills['flutter-development']).toMatchObject({
      version: FLUTTER,
      repo: REPO,
      commit: COMMIT,
      agents: { 'claude-code': '.claude/skills/flutter-development', codex: '.agents/skills/flutter-development', universal: '.agents/skills/flutter-development' },
    })
    expect(requests.some(r => r.url.includes('telemetry'))).toBe(false)
  })

  it('accepts the `npx skills add owner/repo --skill name` form', async () => {
    expect(await run('add', REPO, '--skill', 'image-processing', '-a', 'cursor', '-y', '--no-telemetry')).toBe(0)
    expect(existsSync(project('.cursor', 'skills', 'image-processing', 'SKILL.md'))).toBe(true)
  })

  it('needs --agent when no agent is detected and it cannot ask', async () => {
    expect(await run('add', 'nuxt-development', '--yes')).toBe(2)
    expect(output).toMatch(/--agent/)
  })

  it('streams the install to a local live view with --live', async () => {
    env.env.BROWSER = 'none'
    const done = run('add', 'flutter-development', 'nope-nope', '-a', 'claude-code', '-y', '--no-telemetry', '--live')
    let url: string | undefined
    for (let i = 0; i < 100 && !url; i++) {
      url = output.match(/http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\//)?.[0]
      if (!url) await new Promise(r => setTimeout(r, 20))
    }
    expect(url).toBeDefined()
    // The page connects late on purpose: the CLI waits for it and replays everything.
    const { events } = await readEvents(`${url}events`, 10_000)
    expect(await done).toBe(1)

    const nodes = new Map<string, LiveNode>()
    for (const e of events) if (e.type === 'node') nodes.set(e.node.id, e.node)
    expect(nodes.get('plan')).toMatchObject({ state: 'done', rows: expect.arrayContaining([{ label: 'Agents', value: 'Claude Code', state: 'done' }]) })
    expect(nodes.get('archive')?.state).toBe('done')
    expect(nodes.get('check:flutter-development')).toMatchObject({ state: 'done', subtitle: expect.stringMatching(`^v${escapeRe(FLUTTER)} · \\d+ files$`) })
    expect(nodes.get('check:nope-nope')).toMatchObject({ state: 'failed', note: `Not in ${REPO}.` })
    expect(nodes.get('install:flutter-development')).toMatchObject({ state: 'done', rows: [{ label: '.claude/skills', value: 'written', state: 'done' }] })
    expect(nodes.get('install:nope-nope')?.state).toBe('skipped')
    expect(nodes.get('agent:claude-code')).toMatchObject({ state: 'done', subtitle: '.claude/skills' })
    expect(nodes.get('lock')?.state).toBe('done')
    const edges = new Map<string, string>()
    for (const e of events) if (e.type === 'edge') edges.set(`${e.edge.from}->${e.edge.to}`, e.edge.state)
    expect(edges.get('install:flutter-development->agent:claude-code')).toBe('done')
    expect(edges.get('archive->check:nope-nope')).toBe('failed')
    expect(events.find(e => e.type === 'hello')).toMatchObject({ command: 'panha-skills add flutter-development nope-nope --agent claude-code' })
    expect(events.some(e => e.type === 'log' && /Downloading flutter-development, nope-nope/.test(e.text))).toBe(true)
    expect(events.at(-1)).toMatchObject({ type: 'end', code: 1, stopped: false, summary: expect.stringMatching(/^Installed flutter-development for Claude Code\..*1 skill could not be installed/) })
    // The install itself is the same as without --live.
    expect(existsSync(project('.claude', 'skills', 'flutter-development', 'SKILL.md'))).toBe(true)
    expect(Object.keys((await readLock('project', env)).skills)).toEqual(['flutter-development'])
  })

  it('suggests names for unknown skills', async () => {
    expect(await run('add', 'flutter-dev', '-a', 'claude-code', '-y', '--no-telemetry')).toBe(1)
    expect(output).toMatch(/Did you mean flutter-development/)
  })

  it('never overwrites changed or foreign folders without permission', async () => {
    await run('add', 'flutter-development', '-a', 'claude-code', '-y', '--no-telemetry')
    expect(await run('add', 'flutter-development', '-a', 'claude-code', '-y', '--no-telemetry')).toBe(0)
    expect(output).toMatch(/already installed/)

    const file = project('.claude', 'skills', 'flutter-development', 'SKILL.md')
    appendFileSync(file, '\nMy own notes.\n')
    expect(await run('add', 'flutter-development', '-a', 'claude-code', '-y', '--no-telemetry')).toBe(0)
    expect(output).toMatch(/has local changes/)
    expect(readFileSync(file, 'utf8')).toMatch(/My own notes/)

    expect(await run('add', 'flutter-development', '-a', 'claude-code', '-y', '--force', '--no-telemetry')).toBe(0)
    expect(readFileSync(file, 'utf8')).not.toMatch(/My own notes/)

    // A folder someone else put there.
    mkdirSync(project('.cursor', 'skills', 'nuxt-development'), { recursive: true })
    writeFileSync(project('.cursor', 'skills', 'nuxt-development', 'SKILL.md'), 'mine')
    await run('add', 'nuxt-development', '-a', 'cursor', '-y', '--no-telemetry')
    expect(output).toMatch(/was not installed by panha-skills/)
    expect(read('.cursor', 'skills', 'nuxt-development', 'SKILL.md')).toBe('mine')
  })

  it('never writes through a symbolic link', async () => {
    const outside = join(root, 'outside')
    mkdirSync(outside)
    mkdirSync(project('.cursor', 'skills'), { recursive: true })
    symlinkSync(outside, project('.cursor', 'skills', 'flutter-development'), 'junction')
    await run('add', 'flutter-development', '-a', 'cursor', '-y', '--force', '--no-telemetry')
    expect(output).toMatch(/symbolic link/)
    expect(existsSync(join(outside, 'SKILL.md'))).toBe(false)
  })

  it('drops unsafe archive entries', async () => {
    const skillMd = readFileSync(join(SKILLS_REPO, 'skills', 'image-processing', 'SKILL.md'))
    const entries: TarInput[] = [
      { path: 'r-main/skills/image-processing/SKILL.md', data: new Uint8Array(skillMd) },
      { path: 'r-main/skills/image-processing/../../../../escape.md', data: 'x' },
      { path: 'r-main/skills/image-processing/payload.exe', data: 'MZ' },
      { path: 'r-main/skills/image-processing/.env', data: 'SECRET=1' },
      { path: 'r-main/skills/image-processing/link.md', type: '2', linkname: '/etc/passwd' },
    ]
    repos['evil/repo'] = { index: null, archive: makeTarGz(entries) }
    expect(await run('add', 'image-processing', '--repo', 'evil/repo', '-a', 'claude-code', '-y')).toBe(0)
    const folder = project('.claude', 'skills', 'image-processing')
    expect(existsSync(join(folder, 'SKILL.md'))).toBe(true)
    for (const bad of ['payload.exe', '.env', 'link.md']) expect(existsSync(join(folder, bad)), bad).toBe(false)
    expect(existsSync(join(root, 'escape.md')) || existsSync(project('escape.md'))).toBe(false)
    expect(output).toMatch(/Not installing/)
    // Custom repositories never send install counts.
    expect(requests.some(r => r.url.includes('telemetry'))).toBe(false)
  })

  it('sends one anonymous install count for the official registry', async () => {
    env.env.PANHA_SKILLS_API = 'https://api.example.test'
    await run('add', 'nuxt-development', '-a', 'claude-code', '-y')
    const sent = requests.filter(r => r.url === 'https://api.example.test/api/telemetry/install')
    expect(sent).toHaveLength(1)
    expect(JSON.parse(sent[0]!.body!)).toMatchObject({ skills: ['nuxt-development'], agents: ['claude-code'] })
  })

  it('updates to a new version', async () => {
    await run('add', 'flutter-development', '-a', 'claude-code', '-y', '--no-telemetry')
    expect(await run('update', '-y')).toBe(0)
    expect(output).toMatch(/up to date/)

    // Publish the next minor version.
    const entries = folderEntries(SKILLS_REPO, 'myskill-main').map(e =>
      e.path.endsWith('skills/flutter-development/SKILL.md')
        ? { ...e, data: new TextDecoder().decode(e.data as Uint8Array).replace(`version: "${FLUTTER}"`, `version: "${FLUTTER_NEXT}"`) }
        : e)
    const index = JSON.parse(repos[REPO]!.index!)
    index.skills.find((s: { name: string }) => s.name === 'flutter-development').version = FLUTTER_NEXT
    repos[REPO] = { index: JSON.stringify(index), archive: makeTarGz(entries, 'd'.repeat(40)) }

    expect(await run('update', '-y')).toBe(0)
    expect(output).toMatch(new RegExp(`${escapeRe(FLUTTER)} → v${escapeRe(FLUTTER_NEXT)}`))
    expect(read('.claude', 'skills', 'flutter-development', 'SKILL.md')).toMatch(new RegExp(`version: "${escapeRe(FLUTTER_NEXT)}"`))
    expect((await readLock('project', env)).skills['flutter-development']).toMatchObject({ version: FLUTTER_NEXT, commit: 'd'.repeat(40) })
  })

  it('lists installed skills with their status', async () => {
    await run('add', 'nuxt-development', '-a', 'claude-code', '-y', '--no-telemetry')
    mkdirSync(project('.claude', 'skills', 'hand-made'), { recursive: true })
    writeFileSync(project('.claude', 'skills', 'hand-made', 'SKILL.md'), '---\nname: hand-made\n---\n')
    await run('list', '--installed', '--json')
    const list = JSON.parse(output) as { name: string; status: string; scope: string }[]
    expect(list.filter(i => i.scope === 'project').map(i => [i.name, i.status])).toEqual([['hand-made', 'untracked'], ['nuxt-development', 'ok']])
  })

  it('removes skills, asking before deleting folders it did not install', async () => {
    await run('add', 'flutter-development', 'nuxt-development', '-a', 'claude-code,universal', '-y', '--no-telemetry')
    expect(await run('remove', 'flutter-development', '-y')).toBe(0)
    expect(existsSync(project('.claude', 'skills', 'flutter-development'))).toBe(false)
    expect(existsSync(project('.agents', 'skills', 'flutter-development'))).toBe(false)
    expect(existsSync(project('.claude', 'skills', 'nuxt-development'))).toBe(true)
    expect(Object.keys((await readLock('project', env)).skills)).toEqual(['nuxt-development'])

    expect(await run('remove', 'nuxt-development')).toBe(2) // non-interactive: needs --yes
    expect(existsSync(project('.claude', 'skills', 'nuxt-development'))).toBe(true)

    mkdirSync(project('.claude', 'skills', 'hand-made'), { recursive: true })
    writeFileSync(project('.claude', 'skills', 'hand-made', 'SKILL.md'), 'mine')
    await run('remove', 'hand-made', '-y')
    expect(existsSync(project('.claude', 'skills', 'hand-made'))).toBe(true)
    await run('remove', 'hand-made', '-y', '--force')
    expect(existsSync(project('.claude', 'skills', 'hand-made'))).toBe(false)
  })

  it('ignores lockfile paths that point outside the agent folders', async () => {
    const victim = join(root, 'victim')
    mkdirSync(victim)
    writeFileSync(join(victim, 'SKILL.md'), 'keep me')
    const lock = await readLock('project', env)
    lock.skills.victim = {
      version: '1.0.0', repo: REPO, ref: 'main', commit: null, installedAt: '', updatedAt: '',
      agents: { 'claude-code': '../victim' }, files: {},
    }
    await writeLock('project', env, lock)
    expect(await run('remove', 'victim', '-y')).toBe(0)
    expect(readFileSync(join(victim, 'SKILL.md'), 'utf8')).toBe('keep me')
    expect((await readLock('project', env)).skills.victim).toBeUndefined()
  })

  it('searches, shows info and lists the catalog', async () => {
    expect(await run('search', 'flutter', '--json')).toBe(0)
    expect(JSON.parse(output)[0].name).toBe('flutter-development')
    expect(await run('info', 'nuxt-development')).toBe(0)
    expect(output).toMatch(/npx panha-skills add nuxt-development/)
    expect(await run('list')).toBe(0)
    expect(output).toMatch(/5 skills/)
    expect(await run('info', 'nope-nope')).toBe(1)
  })

  it('works offline from the cached index', async () => {
    await run('list')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed') }))
    expect(await run('search', 'nuxt', '--json')).toBe(0)
    expect(output).toMatch(/nuxt-development/)
    expect(existsSync(join(env.home, '.panha-skills', 'cache'))).toBe(true)
  })

  it('prints a dashboard link with the installed skills', async () => {
    await run('add', 'nuxt-development', '-a', 'cursor', '-y', '--no-telemetry')
    await run('dashboard', '--json')
    const { url, skills } = JSON.parse(output)
    expect(url).toMatch(/^https:\/\/skill\.nhebpanha\.cyou\/dashboard\/installed#import=[A-Za-z0-9_-]+$/)
    expect(skills).toEqual([{ slug: 'nuxt-development', version: '1.1.0', agents: ['cursor'], scope: 'project' }])
  })
})
