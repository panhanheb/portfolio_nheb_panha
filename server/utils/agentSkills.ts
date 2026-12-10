import type { SkillDetail, SkillSummary } from '#shared/skills'

/*
 * Agent skills = the .md files in the repo's `agent/` folder, bundled with the server
 * (nitro.serverAssets in nuxt.config.ts). A file is a skill when its frontmatter has a
 * `name` (used as the URL slug). Optional extras, per the SKILL.md `metadata` map:
 *
 *   ---
 *   name: turnaround-chat-avatar
 *   description: What it does and when to use it.
 *   metadata:
 *     category: Animation
 *     tags: vue, nuxt, avatar
 *     featured: true
 *   ---
 */

export interface AgentSkill {
  summary: SkillSummary
  detail: SkillDetail
  /** The original file, frontmatter included (served as SKILL.md). */
  markdown: string
}

type Frontmatter = Record<string, string | Record<string, string>>

const unquote = (v: string) => v.trim().replace(/^(['"])(.*)\1$/, '$2')

/** Just enough YAML for SKILL.md frontmatter: `key: value`, plus one nested map (`metadata:`). */
const parseFrontmatter = (raw: string): { data: Frontmatter; body: string } => {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/)
  if (!m) return { data: {}, body: raw }
  const data: Frontmatter = {}
  let parent: Record<string, string> | null = null
  for (const line of m[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const nested = line.match(/^\s+([\w-]+):\s*(.*)$/)
    if (nested && parent) { parent[nested[1]!] = unquote(nested[2]!); continue }
    const top = line.match(/^([\w-]+):\s*(.*)$/)
    if (!top) continue
    if (top[2]!.trim() === '') { parent = {}; data[top[1]!] = parent }
    else { parent = null; data[top[1]!] = unquote(top[2]!) }
  }
  return { data, body: raw.slice(m[0].length) }
}

const withoutCode = (md: string) => md.replace(/^\s*```[\s\S]*?^\s*```\s*$/gm, '')

const toSkill = (file: string): AgentSkill | null => {
  // Served as SKILL.md: use LF line endings whatever the checkout uses (Windows gives CRLF).
  const raw = file.replace(/\r\n?/g, '\n')
  const { data, body } = parseFrontmatter(raw)
  const slug = typeof data.name === 'string' ? data.name.trim() : ''
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null

  const meta = (typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, string>
  const h1 = body.match(/^#\s+(.+?)\s*$/m)
  const title = h1 ? stripInline(h1[1]!) : slug
  // The page shows the title itself, so the body starts after the first "# " heading.
  const content = h1 ? body.slice(0, h1.index) + body.slice(h1.index! + h1[0].length) : body

  const prose = withoutCode(content)
  const words = prose.split(/\s+/).filter(Boolean).length
  const { html, toc } = renderMarkdown(content)

  const summary: SkillSummary = {
    slug,
    title,
    description: typeof data.description === 'string' ? data.description : '',
    category: meta.category?.trim() || 'General',
    tags: (meta.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean),
    featured: meta.featured === 'true',
    sections: (prose.match(/^##\s/gm) ?? []).length,
    words,
    minutes: Math.max(1, Math.round(words / 220)),
  }
  return { summary, detail: { ...summary, html, toc }, markdown: raw }
}

const read = async (): Promise<AgentSkill[]> => {
  const storage = useStorage('assets:agent')
  const keys = (await storage.getKeys()).filter((k) => /\.md$/i.test(k))
  const skills: AgentSkill[] = []
  for (const key of keys) {
    const value = await storage.getItemRaw(key)
    const raw = typeof value === 'string' ? value : value ? new TextDecoder().decode(value as Uint8Array) : ''
    const skill = toSkill(raw)
    if (skill) skills.push(skill)
  }
  // Featured first, then A-Z.
  return skills.sort((a, b) =>
    Number(b.summary.featured) - Number(a.summary.featured) || a.summary.title.localeCompare(b.summary.title),
  )
}

let cache: Promise<AgentSkill[]> | undefined

/** All skills, parsed and rendered once per server instance (re-read on every call in dev). */
export const loadAgentSkills = (): Promise<AgentSkill[]> => {
  if (!cache || import.meta.dev) cache = read().catch((err) => { cache = undefined; throw err })
  return cache
}

export const findAgentSkill = async (slug: string) => (await loadAgentSkills()).find((s) => s.summary.slug === slug)
