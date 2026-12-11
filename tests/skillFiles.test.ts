import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { buildSkillFile, parseSkillFile } from '#shared/skillFormat'
import {
  SKILL_FILE_LIMITS,
  checkSkillFiles,
  freeSkillFilePath,
  mentionSkillFile,
  normalizeSkillFilePath,
  readSkillFiles,
  unmentionedSkillFiles,
  uploadPath,
} from '#shared/skillFiles'
import { isTextSkillPath } from '#shared/skillPath'
import { gitBlobSha, planSkillPublish } from '../server/utils/skillPublish'

const file = (path: string, content = '# Doc\n') => ({ path, content })
const messages = (files: { path: string; content: string }[]) => checkSkillFiles(files).map(i => i.message)

describe('skill files: checks', () => {
  it('accepts reference documents and other text files', () => {
    expect(checkSkillFiles([file('references/navigation.md'), file('examples/router.dart', 'void main() {}\n'), file('scripts/check.sh', 'echo ok\n')])).toEqual([])
  })

  it('refuses unsafe, reserved, binary and duplicate paths', () => {
    expect(messages([file('../escape.md')]).join()).toMatch(/relative path segment/)
    expect(messages([file('C:/x.md')]).join()).toMatch(/absolute path/)
    expect(messages([file('references/.env')]).join()).toMatch(/hidden file/)
    expect(messages([file('SKILL.md')]).join()).toMatch(/written from the form/)
    expect(messages([file('changelog.md')]).join()).toMatch(/version's notes/)
    expect(messages([file('assets/logo.png')]).join()).toMatch(/images and PDFs/)
    expect(messages([file('references/payload.exe')]).join()).toMatch(/file type not allowed/)
    expect(messages([file('references/A.md'), file('references/a.md')]).join()).toMatch(/same name/)
    expect(messages([file('references'), file('references/a.md')]).join()).toMatch(/also the name of a folder|file type not allowed/)
    expect(messages([file('')]).join()).toMatch(/empty path/)
  })

  it('enforces the size, count and binary-content limits', () => {
    expect(messages([file('references/big.md', 'x'.repeat(SKILL_FILE_LIMITS.maxFileBytes + 1))]).join()).toMatch(/the limit is 256 KB a file/)
    expect(messages([file('references/bin.md', 'a\u0000b')]).join()).toMatch(/binary data/)
    const many = Array.from({ length: SKILL_FILE_LIMITS.maxFiles + 1 }, (_, i) => file(`references/doc-${i}.md`))
    expect(messages(many).join()).toMatch(/up to 50 extra files/)
  })

  it('reads untrusted JSON without dropping bad entries silently', () => {
    const files = readSkillFiles([{ path: './references\\a.md', content: '\uFEFFa\r\nb' }, 42, { path: 7 }])
    expect(files[0]).toEqual({ path: 'references/a.md', content: 'a\nb' })
    expect(files).toHaveLength(3)
    expect(checkSkillFiles(files).length).toBeGreaterThan(0)
    expect(readSkillFiles('nope')).toEqual([])
  })

  it('tidies typed paths and picks names', () => {
    expect(normalizeSkillFilePath('  /references//x.md ')).toBe('references/x.md')
    expect(uploadPath('C:\\Users\\me\\My Notes (v2).MD')).toBe('references/my-notes-v2.md')
    expect(uploadPath('README')).toBe('references/readme.md')
    expect(freeSkillFilePath([file('references/new-file.md'), file('references/new-file-2.md')])).toBe('references/new-file-3.md')
    expect(isTextSkillPath('references/a.md')).toBe(true)
    expect(isTextSkillPath('assets/a.PDF')).toBe(false)
  })
})

describe('skill files: SKILL.md mentions', () => {
  it('finds files SKILL.md never points to', () => {
    const body = '## Rules\n\nRead `references/navigation.md` for routing.\n'
    expect(unmentionedSkillFiles(body, [file('references/navigation.md'), file('references/release.md')])).toEqual(['references/release.md'])
  })

  it('adds a References section, or a bullet to the existing one', () => {
    const added = mentionSkillFile('## Rules\n\nBe nice.\n', 'references/a.md')
    expect(added).toBe('## Rules\n\nBe nice.\n\n## References\n\n- `references/a.md`\n')
    const again = mentionSkillFile(`${added}\n## Done when\n\nTests pass.\n`, 'references/b.md')
    expect(again).toBe('## Rules\n\nBe nice.\n\n## References\n\n- `references/a.md`\n- `references/b.md`\n\n## Done when\n\nTests pass.\n')
    expect(mentionSkillFile(again, 'references/a.md')).toBe(again)
  })
})

describe('SKILL.md license and compatibility', () => {
  it('keeps the Agent Skills top-level fields when given', () => {
    const text = buildSkillFile({ slug: 'x-skill', title: 'X', description: 'Does x.', version: '1.0.0', license: 'MIT', compatibility: 'Needs Flutter', body: '## A\n\nB\n' })
    expect(text).toMatch(/^---\nname: x-skill\ndescription: Does x\.\nlicense: MIT\ncompatibility: Needs Flutter\nmetadata:/)
    expect(parseSkillFile(text).meta).toMatchObject({ license: 'MIT', compatibility: 'Needs Flutter', version: '1.0.0' })
  })
})

describe('publish to GitHub: plan', () => {
  it('computes git blob ids like git does', async () => {
    expect(await gitBlobSha('')).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    let gitAvailable = true
    let expected = ''
    try {
      expected = execFileSync('git', ['hash-object', '--stdin'], { input: 'hello\n' }).toString().trim()
    } catch { gitAvailable = false }
    if (gitAvailable) expect(await gitBlobSha('hello\n')).toBe(expected)
  })

  it('writes only what changed, deletes removed text files, keeps binary files', async () => {
    const repo = [
      { path: 'SKILL.md', sha: await gitBlobSha('old skill\n') },
      { path: 'CHANGELOG.md', sha: await gitBlobSha('# Changelog\n') },
      { path: 'references/kept.md', sha: await gitBlobSha('same\n') },
      { path: 'references/removed.md', sha: await gitBlobSha('gone\n') },
      { path: 'assets/diagram.png', sha: 'f'.repeat(40) },
    ]
    const { plan, writes, deletes } = await planSkillPublish([
      { path: 'SKILL.md', content: 'new skill\n' },
      { path: 'CHANGELOG.md', content: '# Changelog\n' },
      { path: 'references/kept.md', content: 'same\n' },
      { path: 'references/new.md', content: 'new\n' },
    ], repo)
    expect(plan).toEqual({
      added: ['references/new.md'],
      changed: ['SKILL.md'],
      deleted: ['references/removed.md'],
      unchanged: ['CHANGELOG.md', 'references/kept.md'],
      kept: ['assets/diagram.png'],
    })
    expect(writes.map(w => w.path).sort()).toEqual(['SKILL.md', 'references/new.md'])
    expect(deletes).toEqual(['references/removed.md'])
  })

  it('has nothing to do when the repository already matches', async () => {
    const { writes, deletes } = await planSkillPublish([{ path: 'SKILL.md', content: 'x\n' }], [{ path: 'SKILL.md', sha: await gitBlobSha('x\n') }])
    expect(writes).toEqual([])
    expect(deletes).toEqual([])
  })
})
