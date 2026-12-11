import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { SKILL_NAME_PATTERN, unsafeSkillPath } from '#shared/skillPath'
import { CliError } from '../ui'
import type { SkillFile } from './github'

/*
 * Writes skill folders to disk, and removes them. Nothing downloaded is ever executed: files
 * are written as plain, non-executable files (mode 0644).
 *
 * Safety rules:
 *   - every path is re-checked (shared/skillPath.ts) and must resolve inside the skill folder
 *   - the skill folder must sit directly inside the agent's skills folder
 *   - a skill folder that is a symbolic link is never written through or deleted
 *   - writes go to a temporary sibling folder first, then replace the old folder in one
 *     rename, so an interrupted install never leaves half a skill behind
 *   - a folder is only deleted when it is a skill folder (contains SKILL.md)
 */

export const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')

/** path -> sha256 for a set of files. */
export const hashFiles = (files: SkillFile[]): Record<string, string> =>
  Object.fromEntries(files.map(f => [f.path, sha256(f.data)]).sort(([a], [b]) => a!.localeCompare(b!)))

/** Throw unless `target` is `root` itself or inside it (also across drives on Windows). */
export const assertInside = (root: string, target: string) => {
  const rel = relative(resolve(root), resolve(target))
  if (rel === '') return
  if (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`)) {
    throw new CliError(`Refusing to touch ${target}: it is outside ${root}.`)
  }
}

/** The folder for `slug` inside an agent's skills folder, validated. */
export const skillFolder = (skillsDir: string, slug: string) => {
  if (!SKILL_NAME_PATTERN.test(slug) || slug.length > 64) throw new CliError(`"${slug}" is not a valid skill name.`, 2)
  const dest = resolve(skillsDir, slug)
  assertInside(skillsDir, dest)
  if (dirname(dest) !== resolve(skillsDir)) throw new CliError(`Refusing to install ${slug} outside ${skillsDir}.`)
  return dest
}

const exists = async (path: string) => lstat(path).then(() => true, () => false)

export type FolderState = 'missing' | 'symlink' | 'not-a-folder' | 'folder'

export const folderState = async (path: string): Promise<FolderState> => {
  const st = await lstat(path).catch(() => null)
  if (!st) return 'missing'
  if (st.isSymbolicLink()) return 'symlink'
  return st.isDirectory() ? 'folder' : 'not-a-folder'
}

/** path -> sha256 of every regular file in a folder (links are listed with an empty hash). */
export const hashFolder = async (folder: string): Promise<Record<string, string>> => {
  const out: Record<string, string> = {}
  const walk = async (dir: string) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      const rel = relative(folder, full).split(sep).join('/')
      if (entry.isSymbolicLink()) out[rel] = ''
      else if (entry.isDirectory()) await walk(full)
      else if (entry.isFile()) out[rel] = sha256(await readFile(full))
    }
  }
  await walk(folder)
  return out
}

/** True when the folder's files differ from `expected` (edited, added or deleted files). */
export const isModified = async (folder: string, expected: Record<string, string>): Promise<boolean> => {
  const actual = await hashFolder(folder).catch(() => null)
  if (!actual) return true
  const a = Object.keys(actual)
  const e = Object.keys(expected)
  return a.length !== e.length || a.some(k => actual[k] !== expected[k])
}

/**
 * Write `files` as the skill folder `dest` (replacing what is there). `skillsDir` is the
 * agent's skills folder: `dest` must be directly inside it.
 */
export const writeSkillFolder = async (skillsDir: string, dest: string, files: SkillFile[]) => {
  assertInside(skillsDir, dest)
  const state = await folderState(dest)
  if (state === 'symlink') throw new CliError(`${dest} is a symbolic link. Remove or move it yourself, then install again.`)
  if (state === 'not-a-folder') throw new CliError(`${dest} exists and is not a folder.`)

  await mkdir(skillsDir, { recursive: true })
  const tag = randomBytes(4).toString('hex')
  const tmp = `${dest}.panha-tmp-${tag}`
  const old = `${dest}.panha-old-${tag}`
  try {
    await mkdir(tmp)
    for (const file of files) {
      const problem = unsafeSkillPath(file.path)
      if (problem) throw new CliError(`Refusing ${file.path}: ${problem}.`)
      const target = resolve(tmp, ...file.path.split('/'))
      assertInside(tmp, target)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, file.data, { flag: 'wx', mode: 0o644 })
    }
    if (state === 'folder') await rename(dest, old)
    try {
      await rename(tmp, dest)
    } catch (e) {
      if (state === 'folder') await rename(old, dest).catch(() => {})
      throw e
    }
    if (state === 'folder') await rm(old, { recursive: true, force: true })
  } catch (e) {
    await rm(tmp, { recursive: true, force: true }).catch(() => {})
    if (e instanceof CliError) throw e
    const code = (e as NodeJS.ErrnoException)?.code
    throw new CliError(
      `Could not write ${dest}${code ? ` (${code})` : ''}.`,
      1,
      code === 'EPERM' || code === 'EBUSY' ? 'Close editors or agents that have files in that folder open, then try again.' : undefined,
    )
  }
}

/** Delete a skill folder inside `skillsDir`. Only real folders that contain SKILL.md are deleted. */
export const removeSkillFolder = async (skillsDir: string, dest: string) => {
  assertInside(skillsDir, dest)
  if (resolve(dest) === resolve(skillsDir) || dirname(resolve(dest)) !== resolve(skillsDir)) {
    throw new CliError(`Refusing to delete ${dest}: it is not a skill folder inside ${skillsDir}.`)
  }
  const state = await folderState(dest)
  if (state === 'missing') return false
  if (state !== 'folder') throw new CliError(`Refusing to delete ${dest}: it is not a regular folder.`)
  if (!(await exists(join(dest, 'SKILL.md')))) throw new CliError(`Refusing to delete ${dest}: it has no SKILL.md, so it may not be a skill.`)
  await rm(dest, { recursive: true, force: true })
  return true
}

/** The `name` in a folder's SKILL.md (to recognise skills installed by other tools). */
export const installedSkillName = async (folder: string): Promise<string | null> => {
  const text = await readFile(join(folder, 'SKILL.md'), 'utf8').catch(() => null)
  return text?.match(/^---[\s\S]*?^name:\s*["']?([a-z0-9-]+)["']?\s*$/m)?.[1] ?? null
}
