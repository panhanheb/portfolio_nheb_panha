/*
 * The AI coding agents a skill can be installed into, and where each one looks for skills.
 * One table for the panha-skills CLI (where to write) and the site (docs, install help), so
 * they never disagree. Paths follow each agent's own documentation (checked December 2026):
 *
 *   Claude Code     https://code.claude.com/docs/en/skills
 *   OpenAI Codex    https://developers.openai.com/codex/skills
 *   Cursor          https://cursor.com/docs/skills
 *   OpenCode        https://opencode.ai/docs/skills
 *   GitHub Copilot  https://docs.github.com/en/copilot/concepts/agents/about-agent-skills
 *   Gemini CLI      https://geminicli.com/docs/cli/skills/
 *   .agents/skills  https://agentskills.io/client-implementation/adding-skills-support
 *
 * Agents do NOT share one folder: Claude Code reads only .claude/skills, Codex reads
 * .agents/skills, Cursor .cursor/skills, and so on. Several agents also read the
 * cross-agent .agents/skills folder ("universal" below).
 *
 * To support another agent, add an entry: the CLI and the docs page pick it up.
 */

export type AgentScope = 'project' | 'global'

export interface AgentDefinition {
  /** Used on the command line: --agent claude-code */
  id: string
  name: string
  /** Skills folder inside a project, relative to the project root (forward slashes). */
  projectDir: string
  /** Skills folder for the user (all projects). */
  globalDir: {
    /** Relative to the home folder ("~"). */
    home: string
    /** An environment variable that moves the agent's config folder, and the skills folder inside it. */
    env?: { name: string; subdir: string }
  }
  /** Folders (relative to home) or environment variables whose presence means the agent is set up. */
  detect: { home: string[]; env?: string[] }
  /** Other folders this agent also reads (docs only). */
  alsoReads?: string[]
  docs: string
}

export const AGENTS: readonly AgentDefinition[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    projectDir: '.claude/skills',
    globalDir: { home: '.claude/skills', env: { name: 'CLAUDE_CONFIG_DIR', subdir: 'skills' } },
    detect: { home: ['.claude'], env: ['CLAUDE_CONFIG_DIR'] },
    docs: 'https://code.claude.com/docs/en/skills',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    projectDir: '.agents/skills',
    globalDir: { home: '.agents/skills' },
    detect: { home: ['.codex'], env: ['CODEX_HOME'] },
    docs: 'https://developers.openai.com/codex/skills',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    projectDir: '.cursor/skills',
    globalDir: { home: '.cursor/skills' },
    detect: { home: ['.cursor'] },
    alsoReads: ['.agents/skills', '.claude/skills', '.codex/skills'],
    docs: 'https://cursor.com/docs/skills',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    projectDir: '.opencode/skills',
    // %USERPROFILE%\.config\opencode on Windows too (OpenCode uses XDG paths everywhere).
    globalDir: { home: '.config/opencode/skills', env: { name: 'XDG_CONFIG_HOME', subdir: 'opencode/skills' } },
    detect: { home: ['.config/opencode'] },
    alsoReads: ['.claude/skills', '.agents/skills'],
    docs: 'https://opencode.ai/docs/skills',
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    projectDir: '.github/skills',
    globalDir: { home: '.copilot/skills', env: { name: 'COPILOT_HOME', subdir: 'skills' } },
    detect: { home: ['.copilot'], env: ['COPILOT_HOME'] },
    alsoReads: ['.claude/skills', '.agents/skills'],
    docs: 'https://docs.github.com/en/copilot/concepts/agents/about-agent-skills',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    projectDir: '.gemini/skills',
    globalDir: { home: '.gemini/skills' },
    detect: { home: ['.gemini'] },
    alsoReads: ['.agents/skills'],
    docs: 'https://geminicli.com/docs/cli/skills/',
  },
  {
    id: 'universal',
    name: 'Other agents (.agents/skills)',
    projectDir: '.agents/skills',
    globalDir: { home: '.agents/skills' },
    // Never auto-detected: chosen explicitly. Read by Codex, Cursor, OpenCode, Copilot and Gemini CLI.
    detect: { home: [] },
    docs: 'https://agentskills.io/client-implementation/adding-skills-support',
  },
]

export const AGENT_IDS = AGENTS.map(a => a.id)

export const findAgent = (id: string) => AGENTS.find(a => a.id === id.trim().toLowerCase())

/** Where an agent's skills live, as a display path: ".claude/skills" or "~/.claude/skills". */
export const agentDirLabel = (agent: AgentDefinition, scope: AgentScope) =>
  scope === 'project' ? agent.projectDir : `~/${agent.globalDir.home}`

/**
 * The skills folder for an agent as path segments, to join with the platform's path module:
 *   project -> [cwd, ".claude", "skills"]
 *   global  -> [home, ".claude", "skills"] or [$CLAUDE_CONFIG_DIR, "skills"]
 */
export const agentDirSegments = (
  agent: AgentDefinition,
  scope: AgentScope,
  ctx: { cwd: string; home: string; env: Record<string, string | undefined> },
): string[] => {
  if (scope === 'project') return [ctx.cwd, ...agent.projectDir.split('/')]
  const env = agent.globalDir.env
  const moved = env ? ctx.env[env.name]?.trim() : undefined
  if (env && moved) return [moved, ...env.subdir.split('/')]
  return [ctx.home, ...agent.globalDir.home.split('/')]
}
