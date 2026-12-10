/**
 * Skills registry (see registry.md): SKILL.md guides for AI coding agents, served on
 * skill.example.com and managed in /admin -> Skills. Shared by the server and the pages.
 *
 * Source: the Supabase `skills` tables (supabase_schema.sql, section 10). Until those exist,
 * the repo's agent/*.md files are served instead (server/utils/skillRegistry.ts).
 */

/** Title and description of the skills site's home page (English only). */
export const SKILLS_SEO = {
  title: 'Agent Skills by Nheb Panha: SKILL.md guides for AI coding agents',
  description:
    'Free, copy-ready SKILL.md guides for Claude Code, Codex, Cursor and VS Code agents, written by Nheb Panha from real projects: design systems, UI animation and more.',
  /** Appended to each page's title. */
  suffix: 'Agent Skills by Nheb Panha',
}

export type SkillStatus = 'draft' | 'published' | 'archived'

/** One skill in a list (no body). */
export interface SkillSummary {
  /** URL slug, also the SKILL.md `name` (e.g. "turnaround-chat-avatar"). */
  slug: string
  title: string
  description: string
  /** Category name ("General" when none is set). */
  category: string
  categorySlug: string
  tags: string[]
  /** Shown in the big card at the top of the skills site. */
  featured: boolean
  /** Semantic version, e.g. "1.2.0". */
  version: string
  author: string
  coverImage: string | null
  /** ISO dates (null for skills served from the repo files). */
  updatedAt: string | null
  publishedAt: string | null
  /** Number of "## " sections. */
  sections: number
  words: number
  /** Reading time in minutes (about 220 words a minute). */
  minutes: number
}

export interface SkillHeading {
  id: string
  text: string
  level: 2 | 3
}

/** One skill with its rendered body. */
export interface SkillDetail extends SkillSummary {
  /** Rendered by shared/markdown.ts (raw HTML escaped). */
  html: string
  /** "## " and "### " headings, for the table of contents. */
  toc: SkillHeading[]
  /** false = unlisted: published, but only reachable by its link. */
  listed: boolean
}

/** A category on the public site, with how many listed skills it has. */
export interface SkillCategory {
  slug: string
  name: string
  description: string
  count: number
}

/* ------------------------------- Admin (/admin) ------------------------------- */

export interface AdminSkill {
  id: string
  title: string
  slug: string
  description: string
  categoryId: string | null
  /** The Markdown body; the frontmatter is built from the other fields. */
  content: string
  version: string
  tags: string[]
  coverImage: string | null
  status: SkillStatus
  /** false = unlisted. */
  isPublic: boolean
  featured: boolean
  author: string
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  downloads: number
}

export interface AdminSkillVersion {
  id: string
  version: string
  /** The whole SKILL.md as it was saved. */
  content: string
  changeNotes: string
  createdAt: string
}

export interface AdminSkillCategory {
  id: string
  name: string
  slug: string
  description: string
  sortOrder: number
  /** Skills in this category, any status. */
  skills: number
}

/** What the admin editor sends to create or update a skill. */
export interface SkillInput {
  title: string
  slug: string
  description: string
  categoryId: string | null
  content: string
  version: string
  tags: string[]
  coverImage: string | null
  isPublic: boolean
  featured: boolean
  author: string
  /** Notes for this version's snapshot. */
  changeNotes: string
  /** Create/save and publish in one step. */
  publish?: boolean
}

/** GET /api/skills/manage */
export interface SkillsManageResponse {
  skills: AdminSkill[]
  categories: AdminSkillCategory[]
  /** Every tag used so far (one spelling each), for suggestions. */
  tags: string[]
  /** The repo's agent/*.md files, and whether each is in the registry yet. */
  bundled: { slug: string; title: string; imported: boolean }[]
}
