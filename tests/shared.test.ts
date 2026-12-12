import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { AGENTS, agentDirSegments, findAgent } from '#shared/agents'
import { decodeInstalledLink, encodeInstalledLink } from '#shared/installedLink'
import { edgeKey, installTargets, wirePath } from '#shared/liveFlow'
import { addChangelogEntry, installCommands, isValidRef, isValidRepo, panhaAddCommand, parseChangelog, parseRegistryIndex, skillsCliCommand } from '#shared/registry'
import { compareVersions, isNewer, isSemver } from '#shared/semver'
import { checkSkillFile } from '#shared/skillFormat'
import { isScriptFile, unsafeSkillPath } from '#shared/skillPath'
import { TarError, readTar, stripArchiveRoot } from '#shared/tar'
import { makeTar } from './helpers/tar'

const SKILLS_REPO = fileURLToPath(new URL('../packages/nhebpanha-skills', import.meta.url))

const skill = (front: string, body = '# Title\n\n## Use\n\nDo the thing.\n') => `---\n${front}\n---\n\n${body}`

describe('unsafeSkillPath', () => {
  it('accepts normal skill files', () => {
    for (const p of ['SKILL.md', 'references/setup.md', 'scripts/build.sh', 'assets/logo.png', 'LICENSE', 'a/b/c/d/e.json']) {
      expect(unsafeSkillPath(p), p).toBeNull()
    }
  })
  it.each([
    ['../evil.md', 'relative'],
    ['a/../../evil.md', 'relative'],
    ['./SKILL.md', 'relative'],
    ['/etc/passwd.md', 'absolute'],
    ['C:/Windows/x.md', 'absolute'],
    ['c:x.md', 'absolute'],
    ['a\\..\\b.md', 'backslash'],
    ['.env', 'hidden'],
    ['refs/.git/config.md', 'hidden'],
    ['a//b.md', 'empty'],
    ['bad\u0000name.md', 'control'],
    ['con.md', 'reserved'],
    ['refs/NUL.txt', 'reserved'],
    ['evil.exe', 'not allowed'],
    ['payload', 'not allowed'],
    ['a b.md', 'unsupported'],
    ['name.md.', 'dot'],
    ['a/b/c/d/e/f/g.md', 'deep'],
  ])('rejects %j', (path, reason) => {
    expect(unsafeSkillPath(path)).toMatch(new RegExp(reason, 'i'))
  })
  it('flags scripts', () => {
    expect(isScriptFile('scripts/x.md')).toBe(true)
    expect(isScriptFile('tool.py')).toBe(true)
    expect(isScriptFile('references/a.md')).toBe(false)
  })
})

describe('readTar', () => {
  it('reads files, directories, long paths and the pax commit comment', () => {
    const long = `root/${'deep/'.repeat(25)}file.md`
    const tar = makeTar([
      { path: 'root/', type: '5' },
      { path: 'root/a.md', data: 'hello' },
      { path: long, data: 'x' },
      { path: 'root/link', type: '2', linkname: '../../etc/passwd' },
    ], 'a'.repeat(40))
    const { entries, comment } = readTar(tar)
    expect(comment).toBe('a'.repeat(40))
    expect(entries.map(e => [e.path, e.type])).toEqual([
      ['root', 'directory'],
      ['root/a.md', 'file'],
      [long, 'file'],
      ['root/link', 'other'],
    ])
    expect(new TextDecoder().decode(entries[1]!.data)).toBe('hello')
    expect(entries[3]!.data.length).toBe(0)
  })
  it('enforces size and count limits', () => {
    const tar = makeTar([{ path: 'r/a.md', data: 'x'.repeat(100) }, { path: 'r/b.md', data: 'y' }])
    expect(() => readTar(tar, { maxFileBytes: 10 })).toThrow(TarError)
    expect(() => readTar(tar, { maxEntries: 1 })).toThrow(TarError)
    expect(() => readTar(tar, { maxTotalBytes: 50 })).toThrow(TarError)
  })
  it('rejects truncated archives', () => {
    const tar = makeTar([{ path: 'r/a.md', data: 'x'.repeat(2000) }])
    expect(() => readTar(tar.slice(0, 1024))).toThrow(TarError)
  })
  it('filters entries without keeping their data', () => {
    const tar = makeTar([{ path: 'r/keep.md', data: 'k' }, { path: 'r/skip.md', data: 's' }])
    expect(readTar(tar, { filter: p => p.endsWith('keep.md') }).entries.map(e => e.path)).toEqual(['r/keep.md'])
  })
  it('strips the archive root folder', () => {
    expect(stripArchiveRoot('repo-main/skills/a/SKILL.md')).toBe('skills/a/SKILL.md')
  })
})

describe('semver', () => {
  it('compares versions', () => {
    expect(isSemver('1.2.3')).toBe(true)
    expect(isSemver('1.2')).toBe(false)
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.10')).toBeLessThan(0)
    expect(compareVersions('1.0.0-rc.1', '1.0.0')).toBeLessThan(0)
    expect(compareVersions('v2.0.0', '2.0.0')).toBe(0)
    expect(isNewer('1.2.0', '1.1.9')).toBe(true)
    expect(isNewer('1.2.0', '1.2.0')).toBe(false)
  })
})

describe('checkSkillFile', () => {
  const valid = skill('name: my-skill\ndescription: Does a useful thing for testing. Use when you need to test the validator.\nmetadata:\n  version: "1.0.0"')
  it('accepts a valid skill', () => {
    const r = checkSkillFile(valid, 'my-skill')
    expect(r.errors).toEqual([])
    expect(r.parsed.meta.version).toBe('1.0.0')
  })
  it('requires frontmatter, name and description', () => {
    expect(checkSkillFile('# Just markdown').errors[0]).toMatch(/frontmatter/)
    expect(checkSkillFile(skill('description: x'.padEnd(80, 'x'))).errors.join()).toMatch(/needs a `name`/)
    expect(checkSkillFile(skill('name: a')).errors.join()).toMatch(/description/)
  })
  it('validates the name', () => {
    const d = 'description: A description that is long enough to not warn about it at all.'
    expect(checkSkillFile(skill(`name: My_Skill\n${d}`)).errors.join()).toMatch(/lowercase/)
    expect(checkSkillFile(skill(`name: a--b\n${d}`)).errors.join()).toMatch(/lowercase/)
    expect(checkSkillFile(skill(`name: ${'a'.repeat(65)}\n${d}`)).errors.join()).toMatch(/longer/)
    expect(checkSkillFile(skill(`name: dashboard\n${d}`)).errors.join()).toMatch(/reserved/)
    expect(checkSkillFile(skill(`name: one\n${d}`), 'two').errors.join()).toMatch(/match its folder/)
  })
  it('reports YAML problems and bad versions', () => {
    const d = 'description: A description that is long enough to not warn about it at all.'
    expect(checkSkillFile(skill(`name: a\n${d}\nname: b`)).errors.join()).toMatch(/Frontmatter/)
    expect(checkSkillFile(skill(`name: a\n${d}\n\tbad: tab`)).errors.join()).toMatch(/Frontmatter/)
    expect(checkSkillFile(skill(`name: a\n${d}\nmetadata:\n  version: one`)).errors.join()).toMatch(/version/)
  })
  it('requires instructions', () => {
    const d = 'description: A description that is long enough to not warn about it at all.'
    expect(checkSkillFile(skill(`name: a\n${d}`, '')).errors.join()).toMatch(/no instructions/)
  })

  const examples = readdirSync(join(SKILLS_REPO, 'skills'))
  it.each(examples)('example skill %s is valid', name => {
    const r = checkSkillFile(readFileSync(join(SKILLS_REPO, 'skills', name, 'SKILL.md'), 'utf8'), name)
    expect(r.errors).toEqual([])
    expect(r.warnings).toEqual([])
  })
})

describe('registry helpers', () => {
  it('validates repositories and refs', () => {
    expect(isValidRepo('panhanheb/nhebpanha-skills')).toBe(true)
    for (const bad of ['panhanheb', 'a/b/c', '-a/b', 'a/b.git', 'a/../b', 'a/b c']) expect(isValidRepo(bad), bad).toBe(false)
    expect(isValidRef('main')).toBe(true)
    expect(isValidRef('release/1.0')).toBe(true)
    for (const bad of ['../main', 'a..b', '-x', 'a//b', 'main/', 'a b']) expect(isValidRef(bad), bad).toBe(false)
  })
  it('parses the committed registry index', () => {
    const index = parseRegistryIndex(readFileSync(join(SKILLS_REPO, 'registry', 'skills.json'), 'utf8'))
    expect(index?.skills.map(s => s.name).sort()).toEqual(readdirSync(join(SKILLS_REPO, 'skills')).sort())
    expect(parseRegistryIndex('{"schemaVersion":2}')).toBeNull()
    expect(parseRegistryIndex('not json')).toBeNull()
  })
  it('parses and extends changelogs', () => {
    const text = '# Changelog\n\n## [1.1.0] - 2026-11-02\n\n- Added X\n\n## 1.0.0\n\n- First\n'
    expect(parseChangelog(text)).toEqual([
      { version: '1.1.0', date: '2026-11-02', body: '- Added X' },
      { version: '1.0.0', date: null, body: '- First' },
    ])
    const next = addChangelogEntry(text, '1.2.0', '2026-12-01', 'New things\n- More')
    expect(parseChangelog(next).map(e => e.version)).toEqual(['1.2.0', '1.1.0', '1.0.0'])
    expect(parseChangelog(next)[0]!.body).toBe('- New things\n- More')
    expect(addChangelogEntry(next, '1.2.0', '2026-12-02', 'again')).toBe(next)
    expect(addChangelogEntry(null, '1.0.0', '2026-01-01', '')).toBe('# Changelog\n\n## [1.0.0] - 2026-01-01\n\n- Updated.\n')
  })
  it('builds install commands', () => {
    const cmds = installCommands({ slug: 'x', repo: 'o/r', installable: true, downloadUrl: 'https://s/api/skills/x/download' })
    expect(cmds.panha).toBe('npx panha-skills add x')
    // Names the agent: without -a, `npx skills` reuses the last agents picked, which may leave Claude Code out.
    expect(cmds.skills).toBe('npx skills add o/r --skill x -a claude-code')
    expect(installCommands({ slug: 'x', repo: 'o/r', installable: false, downloadUrl: 'u' }).panha).toBeNull()
  })
  it('builds the skills CLI command for any agent, with our agent ids', () => {
    expect(skillsCliCommand('o/r', 'x', { agent: 'cursor', global: true })).toBe('npx skills add o/r --skill x -a cursor -g')
    expect(skillsCliCommand('o/r', 'x', { agent: '' })).toBe('npx skills add o/r --skill x -a claude-code')
  })
  it('spells out the live preview\'s choices for panha-skills', () => {
    expect(panhaAddCommand('x')).toBe('npx panha-skills add x')
    expect(panhaAddCommand('x', { agents: ['claude-code', 'cursor'], global: true, live: true })).toBe('npx panha-skills add x -a claude-code,cursor -g --live')
    expect(panhaAddCommand('x', { agents: [] })).toBe('npx panha-skills add x')
  })
})

describe('live flow', () => {
  const pick = (...ids: string[]) => ids.map(id => findAgent(id)!)
  it('writes one copy per folder, shared by the agents that read it', () => {
    expect(installTargets(pick('claude-code', 'codex', 'universal'), 'project', 'x')).toEqual([
      { folder: '.claude/skills/x', agents: ['Claude Code'] },
      { folder: '.agents/skills/x', agents: ['OpenAI Codex', 'Other agents (.agents/skills)'] },
    ])
    expect(installTargets(pick('opencode'), 'global', 'x')).toEqual([{ folder: '~/.config/opencode/skills/x', agents: ['OpenCode'] }])
  })
  it('draws wires left to right', () => {
    expect(wirePath(0, 10, 100, 50)).toBe('M 0.0 10.0 C 45.0 10.0, 55.0 50.0, 100.0 50.0')
    // Close cards still get a visible curve.
    expect(wirePath(0, 0, 20, 0)).toBe('M 0.0 0.0 C 40.0 0.0, -20.0 0.0, 20.0 0.0')
    expect(edgeKey('a', 'b')).toBe('a->b')
  })
})

describe('agents', () => {
  const ctx = { cwd: '/work', home: '/home/me', env: {} as Record<string, string | undefined> }
  it('resolves project and global folders', () => {
    const claude = findAgent('claude-code')!
    expect(agentDirSegments(claude, 'project', ctx)).toEqual(['/work', '.claude', 'skills'])
    expect(agentDirSegments(claude, 'global', ctx)).toEqual(['/home/me', '.claude', 'skills'])
    expect(agentDirSegments(claude, 'global', { ...ctx, env: { CLAUDE_CONFIG_DIR: '/cfg' } })).toEqual(['/cfg', 'skills'])
    expect(agentDirSegments(findAgent('opencode')!, 'global', { ...ctx, env: { XDG_CONFIG_HOME: '/xdg' } })).toEqual(['/xdg', 'opencode', 'skills'])
  })
  it('has unique ids and safe relative folders', () => {
    expect(new Set(AGENTS.map(a => a.id)).size).toBe(AGENTS.length)
    for (const a of AGENTS) {
      for (const dir of [a.projectDir, a.globalDir.home]) {
        expect(dir.split('/').every(s => s && s !== '..' && s !== '.'), `${a.id}: ${dir}`).toBe(true)
      }
    }
  })
})

describe('installed link', () => {
  it('round-trips', () => {
    const items = [
      { slug: 'flutter-development', version: '1.2.0', agents: ['claude-code', 'cursor'], scope: 'project' as const },
      { slug: 'my-own', version: null, agents: ['codex'], scope: 'global' as const },
    ]
    expect(decodeInstalledLink(encodeInstalledLink(items))).toEqual(items)
  })
  it('drops invalid rows and rejects junk', () => {
    const data = btoa(JSON.stringify([['../x', '1.0.0', 'claude-code', 'p'], ['ok', 'nope', 'evil,cursor', 'g'], ['ok', '1.0.0', '', 'g'], 'x']))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    expect(decodeInstalledLink(data)).toEqual([{ slug: 'ok', version: null, agents: ['cursor'], scope: 'global' }])
    expect(decodeInstalledLink('***')).toBeNull()
    expect(decodeInstalledLink(btoa('{"a":1}'))).toBeNull()
  })
})
