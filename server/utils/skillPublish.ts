import type { GitHubPublishPlan } from '#shared/skills'
import { isTextSkillPath } from '#shared/skillPath'

/*
 * "Publish to GitHub" for a skill written in /admin: work out what changes in its folder
 * (skills/<slug>/) before committing, so the admin can see it first and unchanged files are
 * left alone. Pure functions (no Nitro imports), so the tests can run them.
 */

const encoder = new TextEncoder()

/** Git's id for a file's content, as GitHub's tree API reports it: sha1("blob <size>\0" + bytes). */
export const gitBlobSha = async (content: string | Uint8Array) => {
  const bytes = typeof content === 'string' ? encoder.encode(content) : content
  const header = encoder.encode(`blob ${bytes.byteLength}\0`)
  const data = new Uint8Array(header.byteLength + bytes.byteLength)
  data.set(header)
  data.set(bytes, header.byteLength)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', data))
  return [...digest].map(b => b.toString(16).padStart(2, '0')).join('')
}

export interface PublishFile {
  /** Relative to the skill folder. */
  path: string
  content: string
}

export interface PublishPlanResult {
  plan: GitHubPublishPlan
  /** Files to write (added or changed). */
  writes: PublishFile[]
  /** Paths to delete. */
  deletes: string[]
}

/**
 * Compare what the skill should contain (`desired`: SKILL.md, CHANGELOG.md and its extra files)
 * with the folder in the repository (`repo`: path and blob sha of each file there now).
 *
 * Text files in the repository that the skill no longer has are deleted: the dashboard holds
 * every text file of a skill, so a missing one was removed there. Binary files (images, PDFs)
 * can't be edited in the dashboard, so they are always kept.
 */
export const planSkillPublish = async (desired: PublishFile[], repo: { path: string; sha: string }[]): Promise<PublishPlanResult> => {
  const plan: GitHubPublishPlan = { added: [], changed: [], deleted: [], unchanged: [], kept: [] }
  const writes: PublishFile[] = []
  const deletes: string[] = []
  const inRepo = new Map(repo.map(f => [f.path, f.sha]))
  const wanted = new Set(desired.map(f => f.path))

  for (const f of desired) {
    const sha = inRepo.get(f.path)
    if (sha === undefined) {
      plan.added.push(f.path)
      writes.push(f)
    } else if (sha === (await gitBlobSha(f.content))) {
      plan.unchanged.push(f.path)
    } else {
      plan.changed.push(f.path)
      writes.push(f)
    }
  }
  for (const f of repo) {
    if (wanted.has(f.path)) continue
    if (isTextSkillPath(f.path)) {
      plan.deleted.push(f.path)
      deletes.push(f.path)
    } else {
      plan.kept.push(f.path)
    }
  }
  for (const list of Object.values(plan)) list.sort()
  return { plan, writes, deletes }
}
