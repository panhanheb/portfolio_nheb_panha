import type { SkillFile } from './skillFiles'

/**
 * Skills registry (see SKILLS_REGISTRY.md and registry.md): SKILL.md guides for AI coding agents,
 * served on skill.example.com and managed in /admin -> Skills. Shared by the server and the pages.
 *
 * Sources, merged by slug (server/utils/skillRegistry.ts):
 *   github    the public skills repository (shared/registry.ts): installable with the CLI
 *   database  skills written in /admin (Supabase `skills` tables, supabase_schema.sql section 10)
 *   bundled   the repo's agent/*.md files, served when the database isn't set up
 */

/** Title and description of the skills site's home page (English only). */
export const SKILLS_SEO = {
  title: 'Nheb Panha Skills: Agent Skills registry for AI coding agents',
  description:
    'Discover and install SKILL.md Agent Skills for Claude Code, Codex, Cursor and OpenCode with one command: npx panha-skills add. Written by Nheb Panha from real projects.',
  /** Appended to each page's title. */
  suffix: 'Nheb Panha Skills',
}

export type SkillStatus = 'draft' | 'published' | 'archived'

/** Where a published skill comes from (see above). */
export type SkillSource = 'github' | 'database' | 'bundled'

/** Sort orders of the public list. */
export const SKILL_SORTS = ['featured', 'popular', 'updated', 'name'] as const
export type SkillSort = (typeof SKILL_SORTS)[number]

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
  source: SkillSource
  /** In the GitHub repository, so `npx panha-skills add <slug>` installs it. */
  installable: boolean
  /** The skill's folder on GitHub (installable skills only). */
  repoUrl: string | null
  /** Installs with the CLI plus downloads from the site; null when stats aren't available. */
  installs: number | null
  /** The same, over the last 7 days. */
  installsWeek: number | null
  /** People who saved it to their favorites; null when stats aren't available. */
  favorites: number | null
}

export interface SkillHeading {
  id: string
  text: string
  level: 2 | 3
}

/** A file in the skill's folder (SKILL.md, references/..., scripts/...). */
export interface SkillFileInfo {
  /** Relative to the skill folder. */
  path: string
  size: number
  /** View it on GitHub (null for skills not in the repository). */
  url: string | null
  /** A helper script: installed as a plain file, flagged "review before running". */
  script: boolean
}

export interface SkillChangelogEntry {
  version: string
  date: string | null
  /** Rendered Markdown (raw HTML escaped). */
  html: string
}

/** One skill with its rendered body. */
export interface SkillDetail extends SkillSummary {
  /** Rendered by shared/markdown.ts (raw HTML escaped). */
  html: string
  /** "## " and "### " headings, for the table of contents. */
  toc: SkillHeading[]
  /** false = unlisted: published, but only reachable by its link. */
  listed: boolean
  /** GitHub repository ("owner/name") of installable skills. */
  repo: string | null
  license: string | null
  /** Every file the CLI installs (installable skills), or just SKILL.md. */
  files: SkillFileInfo[]
  /** From the skill's CHANGELOG.md (newest first); empty when there is none. */
  changelog: SkillChangelogEntry[]
  /** Up to 3 listed skills sharing its category or tags. */
  related: SkillSummary[]
}

/** GET /api/skills?page=... (pagination also comes back in X-Total-Count / Link headers). */
export interface SkillPage {
  items: SkillSummary[]
  total: number
  page: number
  pageSize: number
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
  /** Extra files next to SKILL.md (references/*.md and other text files). */
  files: SkillFile[]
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
  /** The extra files as they were saved (empty for versions saved before files existed). */
  files: SkillFile[]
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
  /** Extra files (checked by shared/skillFiles.ts). */
  files: SkillFile[]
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

/* ------------------------- Admin: GitHub registry (/admin) ------------------------- */

export interface RegistryIssue {
  /** Repository-relative path. */
  path: string
  level: 'error' | 'warning'
  message: string
}

/** One published skill as /admin sees it: where it comes from and its curation. */
export interface RegistryStatusSkill {
  slug: string
  title: string
  version: string
  source: SkillSource
  listed: boolean
  featured: boolean
  /** The admin's switches (skill_curation), null when none are set. */
  curation: { featured: boolean | null; hidden: boolean } | null
  installs: number | null
  /** Files the CLI installs (GitHub skills), 1 otherwise. */
  files: number
  repoUrl: string | null
}

/** GET /api/registry/status (admin). */
export interface RegistryStatus {
  github: null | {
    repo: string
    branch: string
    /** NUXT_GITHUB_TOKEN is set (publishing needs it). */
    tokenConfigured: boolean
    /** NUXT_GITHUB_WEBHOOK_SECRET is set. */
    webhookConfigured: boolean
    commit: string | null
    fetchedAt: string | null
    checkedAt: string | null
    /** Last error talking to GitHub (the last good snapshot is still served). */
    error: string | null
    rateLimit: { limit: number | null; remaining: number | null; resetAt: string | null }
    indexGeneratedAt: string | null
    issues: RegistryIssue[]
    unindexed: string[]
  }
  /** The Supabase skills tables answered. */
  databaseReady: boolean
  skills: RegistryStatusSkill[]
}

/** POST /api/skills/<id>/github and DELETE /api/registry/skills/<slug> (admin). */
export interface GitHubCommitResult {
  commit: string
  url: string
}

/** What "Publish to GitHub" changes in skills/<slug>/ (paths relative to that folder). */
export interface GitHubPublishPlan {
  added: string[]
  changed: string[]
  /** Text files in the repository that the skill no longer has. */
  deleted: string[]
  unchanged: string[]
  /** Images and other binary files in the repository: never touched. */
  kept: string[]
}

/** POST /api/skills/<id>/github: { dryRun: true } returns the plan only; otherwise it commits. */
export interface GitHubPublishResult {
  plan: GitHubPublishPlan
  /** null when nothing changed (or for a dry run). */
  commit: string | null
  url: string | null
}

/** POST /api/skills/import-github (admin): a GitHub skill copied into the dashboard to edit. */
export interface GitHubImportResult {
  skill: AdminSkill
  /** Extra files copied with it. */
  files: number
  /** Files left in the repository only, and why (binary, not UTF-8, too big). */
  skipped: { path: string; reason: string }[]
}
