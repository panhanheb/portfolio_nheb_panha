/**
 * Agent skills: the SKILL.md-style guides in the repo's `agent/` folder, served on
 * skill.example.com. Shared by the server (server/utils/agentSkills.ts) and the pages.
 */

/** Title and description of the skills site's home page (English only). */
export const SKILLS_SEO = {
  title: 'Agent Skills by Nheb Panha: SKILL.md guides for AI coding agents',
  description:
    'Free, copy-ready SKILL.md guides for Claude Code, Codex, Cursor and VS Code agents, written by Nheb Panha from real projects: design systems, UI animation and more.',
  /** Appended to each skill's title. */
  suffix: 'Agent Skills by Nheb Panha',
}

/** One skill in the list (no body). */
export interface SkillSummary {
  /** URL slug, from the frontmatter `name` (e.g. "turnaround-chat-avatar"). */
  slug: string
  /** First "# Heading" of the file. */
  title: string
  description: string
  /** frontmatter `metadata.category`, else "General". */
  category: string
  /** frontmatter `metadata.tags` (comma separated). */
  tags: string[]
  /** frontmatter `metadata.featured: true` puts it in the big card on top. */
  featured: boolean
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
  /** Rendered from the repo's own Markdown (trusted content). */
  html: string
  /** "## " and "### " headings, for the table of contents. */
  toc: SkillHeading[]
}
