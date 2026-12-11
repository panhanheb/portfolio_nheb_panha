import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { RepoSnapshot } from '../server/utils/github'
import { readGitHubSkills } from '../server/utils/githubRegistry'
import { folderEntries } from './helpers/tar'

const SKILLS_REPO = fileURLToPath(new URL('../packages/nhebpanha-skills', import.meta.url))
const enc = new TextEncoder()

/** A snapshot like server/utils/github.ts makes from the codeload archive. */
const snapshotOf = (files: Record<string, string | Uint8Array>): RepoSnapshot => ({
  repo: 'panhanheb/nhebpanha-skills',
  branch: 'main',
  commit: 'b'.repeat(40),
  fetchedAt: Date.now(),
  files: new Map(Object.entries(files).map(([k, v]) => [k, typeof v === 'string' ? enc.encode(v) : v])),
})

const repoSnapshot = () => {
  const files: Record<string, Uint8Array> = {}
  for (const e of folderEntries(join(SKILLS_REPO, 'skills'), 'skills')) if (e.data) files[e.path] = e.data as Uint8Array
  files['registry/skills.json'] = new Uint8Array(readFileSync(join(SKILLS_REPO, 'registry', 'skills.json')))
  return snapshotOf(files)
}

const SKILL = (name: string, extra = '') =>
  `---\nname: ${name}\ndescription: A test skill that is described well enough for the validator to accept it.\nmetadata:\n  version: "2.0.0"\n${extra}---\n\n# ${name}\n\n## Steps\n\nDo it.\n`

describe('readGitHubSkills', () => {
  it('reads the example skills repository without issues', () => {
    const registry = readGitHubSkills(repoSnapshot())
    expect(registry.issues.filter(i => i.level === 'error')).toEqual([])
    expect(registry.unindexed).toEqual([])
    const flutter = registry.skills.find(s => s.slug === 'flutter-development')!
    // The version in the skill's own SKILL.md, so releasing the skill doesn't break this test.
    const version = readFileSync(join(SKILLS_REPO, 'skills', 'flutter-development', 'SKILL.md'), 'utf8').match(/version: "([^"]+)"/)![1]
    expect(flutter.version).toBe(version)
    expect(flutter.featured).toBe(true)
    expect(flutter.files.map(f => f.path)).toContain('references/architecture.md')
    expect(flutter.changelog[0]?.version).toBe(version)
  })

  it('finds new skills before the index lists them', () => {
    const snap = repoSnapshot()
    snap.files.set('skills/brand-new/SKILL.md', enc.encode(SKILL('brand-new')))
    const registry = readGitHubSkills(snap)
    expect(registry.skills.map(s => s.slug)).toContain('brand-new')
    expect(registry.unindexed).toContain('brand-new')
  })

  it('leaves out invalid skills and unsafe files, and reports them', () => {
    const registry = readGitHubSkills(snapshotOf({
      'skills/good/SKILL.md': SKILL('good'),
      'skills/good/references/ok.md': '# ok',
      'skills/good/tool.exe': 'MZ',
      'skills/good/.hidden.md': 'x',
      'skills/mismatch/SKILL.md': SKILL('other-name'),
      'skills/no-skill-md/README.md': '# nope',
      'skills/binary/SKILL.md': new Uint8Array([0xff, 0xfe, 0x00]),
    }))
    expect(registry.skills.map(s => s.slug)).toEqual(['good'])
    expect(registry.skills[0]!.files.map(f => f.path).sort()).toEqual(['SKILL.md', 'references/ok.md'])
    const messages = registry.issues.map(i => `${i.path}: ${i.message}`).join('\n')
    expect(messages).toMatch(/tool\.exe/)
    expect(messages).toMatch(/\.hidden\.md/)
    expect(messages).toMatch(/must match its folder/)
    expect(messages).toMatch(/no SKILL\.md/)
    expect(messages).toMatch(/UTF-8/)
  })
})

describe('skills repository', () => {
  it('passes `build-registry --check` (valid skills, index up to date)', () => {
    const out = execFileSync(process.execPath, [join(SKILLS_REPO, 'scripts', 'build-registry.mjs'), '--check'], { cwd: SKILLS_REPO, encoding: 'utf8' })
    expect(out).toMatch(/OK/)
  })
})
