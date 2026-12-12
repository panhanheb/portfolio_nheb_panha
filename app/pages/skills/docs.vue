<template>
  <div>
    <SkillsPageHeader eyebrow="Documentation" title="Install, use and publish Agent Skills" lead="The panha-skills CLI, where each agent reads skills, the SKILL.md format, and the public API." />

    <div class="container-page grid gap-12 pb-24 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
      <!-- Contents -->
      <aside class="hidden lg:block">
        <nav class="sticky top-24" aria-label="On this page">
          <p class="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">On this page</p>
          <ul class="mt-3 grid gap-1 border-l border-line text-sm">
            <li v-for="s in SECTIONS" :key="s.id">
              <a :href="`#${s.id}`" class="-ml-px block border-l border-transparent py-1 pl-4 text-on-surface-variant transition-colors hover:border-primary hover:text-on-surface">{{ s.label }}</a>
            </li>
          </ul>
        </nav>
      </aside>

      <div class="docs min-w-0">
        <!-- Quick start -->
        <section id="quick-start" aria-labelledby="h-quick-start">
          <h2 id="h-quick-start">Quick start</h2>
          <p>You need Node.js 18 or newer. Nothing to install first: <code>npx</code> runs the latest CLI.</p>
          <ol class="steps">
            <li>
              <p>Find a skill, on this site or in your terminal:</p>
              <RegistryCommandLine command="npx panha-skills search flutter" />
            </li>
            <li>
              <p>Install it from your project's folder. The CLI finds the agents you use and asks where to put the skill:</p>
              <RegistryCommandLine command="npx panha-skills add flutter-development" />
            </li>
            <li>
              <p>Start a new session in your agent. It loads a skill when a task matches the skill's description.</p>
            </li>
          </ol>
          <p>
            The open <code>skills</code> CLI works too, because the registry follows the
            <a href="https://agentskills.io" target="_blank" rel="noopener">Agent Skills</a> layout. Name your agent with
            <code>-a</code> (<code>-g</code> for every project): without it, <code>skills</code> reuses the agents you picked
            last time, which can leave Claude Code out.
          </p>
          <RegistryCommandLine :command="skillsCliCommand(repo, 'flutter-development')" />
        </section>

        <!-- CLI -->
        <section id="cli" aria-labelledby="h-cli">
          <h2 id="h-cli">CLI reference</h2>
          <p>
            <code>panha-skills</code> has no dependencies and never runs anything it downloads. Every command takes
            <code>--help</code>. Exit codes: <code>0</code> success, <code>1</code> failure, <code>2</code> wrong usage,
            <code>130</code> cancelled.
          </p>
          <div v-for="cmd in CLI" :id="`cli-${cmd.name}`" :key="cmd.name" class="command">
            <h3><code>{{ cmd.usage }}</code></h3>
            <p>{{ cmd.text }}</p>
            <div class="grid gap-2">
              <RegistryCommandLine v-for="ex in cmd.examples" :key="ex" :command="ex" />
            </div>
          </div>

          <h3 id="cli-options">Options</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th scope="col">Option</th><th scope="col">What it does</th></tr></thead>
              <tbody>
                <tr v-for="o in OPTIONS" :key="o[0]"><td><code>{{ o[0] }}</code></td><td>{{ o[1] }}</td></tr>
              </tbody>
            </table>
          </div>

          <h3 id="cli-environment">Environment variables</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th scope="col">Variable</th><th scope="col">What it does</th></tr></thead>
              <tbody>
                <tr v-for="o in ENV" :key="o[0]"><td><code>{{ o[0] }}</code></td><td>{{ o[1] }}</td></tr>
              </tbody>
            </table>
          </div>

          <h3 id="cli-lockfile">The lockfile</h3>
          <p>
            Installs are recorded in <code>panha-skills.lock.json</code> in your project (commit it, so your team gets the
            same skills) or in <code>~/.panha-skills/lock.json</code> for <code>--global</code>. It stores each skill's
            version, source commit, the folder per agent, and a SHA-256 of every file. That is how <code>update</code> and
            <code>remove</code> know when you edited a skill: they never replace or delete your changes without asking
            (or <code>--force</code>).
          </p>
        </section>

        <!-- Agents -->
        <section id="agents" aria-labelledby="h-agents">
          <h2 id="h-agents">Where each agent reads skills</h2>
          <p>
            Pass these ids to <code>--agent</code>. Project folders are relative to where you run the CLI; global folders
            are in your home folder, unless the agent's own environment variable moves them.
          </p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th scope="col">Agent</th><th scope="col"><code>--agent</code></th><th scope="col">Project</th><th scope="col">Global</th></tr>
              </thead>
              <tbody>
                <tr v-for="a in AGENTS" :key="a.id">
                  <td><a :href="a.docs" target="_blank" rel="noopener">{{ a.name }}</a></td>
                  <td><code>{{ a.id }}</code></td>
                  <td><code>{{ a.projectDir }}</code></td>
                  <td>
                    <code>~/{{ a.globalDir.home }}</code>
                    <span v-if="a.globalDir.env" class="block text-xs text-on-surface-variant">or <code>${{ a.globalDir.env.name }}/{{ a.globalDir.env.subdir }}</code></span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            <code>universal</code> writes to <code>.agents/skills</code>, the shared folder several agents read. The CLI
            detects an agent from its config folder (for example <code>~/.claude</code>) or an existing skills folder in the
            project; <code>npx panha-skills agents</code> shows what it found.
          </p>
        </section>

        <!-- Troubleshooting -->
        <section id="not-showing" aria-labelledby="h-not-showing">
          <h2 id="h-not-showing">The agent doesn't see the skill</h2>
          <ul>
            <li>
              <strong>Start a new session.</strong> Agents read their skills folders when a session starts. In Claude Code,
              <code>/skills</code> lists the skills it loaded.
            </li>
            <li>
              <strong>Check the folder.</strong> Each agent reads only its own folders (table above). Claude Code reads
              <code>.claude/skills</code> in the project and <code>~/.claude/skills</code>, never <code>.agents/skills</code>.
              <code>npx panha-skills list --installed</code> shows where each skill is and which agents read it.
            </li>
            <li>
              <strong>Name the agent with the <code>skills</code> CLI.</strong> Without <code>-a</code>,
              <code>npx skills add</code> installs for the agents you picked last time, in any project. If Claude Code wasn't
              one of them, the skill only lands in <code>.agents/skills</code>. Install it again for Claude Code:
            </li>
          </ul>
          <RegistryCommandLine :command="skillsCliCommand(repo, 'nuxt-development', { global: true })" />
          <p>
            A project install (no <code>-g</code>) is only seen in that project: start the agent from the project's root folder.
          </p>
        </section>

        <!-- Format -->
        <section id="skill-format" aria-labelledby="h-format">
          <h2 id="h-format">The SKILL.md format</h2>
          <p>
            A skill is a folder with a <code>SKILL.md</code>: YAML frontmatter, then Markdown instructions. Optional
            folders hold detail the agent reads only when needed.
          </p>
          <pre class="code-surface"><code>{{ TREE }}</code></pre>
          <pre class="code-surface"><code>{{ FRONTMATTER }}</code></pre>
          <div class="table-wrap">
            <table>
              <thead><tr><th scope="col">Field</th><th scope="col">Rule</th></tr></thead>
              <tbody>
                <tr v-for="f in FIELDS" :key="f[0]"><td><code>{{ f[0] }}</code></td><td>{{ f[1] }}</td></tr>
              </tbody>
            </table>
          </div>
          <p>Keep <code>SKILL.md</code> under 500 lines and move long reference material into <code>references/</code>.</p>
        </section>

        <!-- Publishing -->
        <section id="publishing" aria-labelledby="h-publishing">
          <h2 id="h-publishing">Publishing a skill</h2>
          <ol class="steps">
            <li><p>Fork <a :href="repoHref" target="_blank" rel="noopener">{{ repo }}</a> and add <code>skills/&lt;name&gt;/SKILL.md</code> (plus a <code>CHANGELOG.md</code>).</p></li>
            <li>
              <p>Check it locally. This validates every skill and rebuilds <code>registry/skills.json</code>:</p>
              <RegistryCommandLine command="npm run check" />
            </li>
            <li><p>Open a pull request. CI runs the same checks; after the merge it rebuilds the index, and the skill appears here within a minute.</p></li>
          </ol>
          <p>To ship a new version, raise <code>metadata.version</code> and add a <code>## [x.y.z] - YYYY-MM-DD</code> section to the changelog. Installed copies pick it up with <code>npx panha-skills update</code>.</p>
        </section>

        <!-- API -->
        <section id="api" aria-labelledby="h-api">
          <h2 id="h-api">Public API</h2>
          <p>Read-only JSON, no key needed, rate limited per IP. Responses are cached for about a minute.</p>
          <div class="table-wrap">
            <table>
              <thead><tr><th scope="col">Endpoint</th><th scope="col">Returns</th></tr></thead>
              <tbody>
                <tr v-for="e in API" :key="e[0]"><td><code>{{ e[0] }}</code></td><td>{{ e[1] }}</td></tr>
              </tbody>
            </table>
          </div>
          <RegistryCommandLine :command="`curl -s '${origin}/api/skills?q=flutter&sort=popular&page=1&pageSize=12'`" />
        </section>

        <!-- Security -->
        <section id="security" aria-labelledby="h-security">
          <h2 id="h-security">Security</h2>
          <ul>
            <li>Skills are instructions for your agent. Read a skill before you install it, the same as any code you add.</li>
            <li>The CLI copies files and never runs them. Files in <code>scripts/</code> are flagged; review them before letting an agent run them.</li>
            <li><code>--live</code> serves its page from your computer only (<code>127.0.0.1</code>), behind a random link, and only shows the install: it can't change anything. It stops when the command ends.</li>
            <li>Downloads come straight from GitHub. Every path is checked: no <code>..</code>, absolute paths, links, hidden files or unknown file types, with size limits per file and per skill.</li>
            <li>Skill folders are only written inside an agent's skills folder, through a temporary folder, so a failed install leaves nothing half-written. Symbolic links are never followed.</li>
            <li>Every <code>SKILL.md</code> is validated (frontmatter, name, description, version) in CI, on this site and again by the CLI.</li>
          </ul>
          <p>Found a problem? Open an issue on <a :href="`${repoHref}/issues`" target="_blank" rel="noopener">GitHub</a>.</p>
        </section>

        <!-- Telemetry -->
        <section id="telemetry" aria-labelledby="h-telemetry">
          <h2 id="h-telemetry">Install counts</h2>
          <p>
            After a successful <code>add</code> from the official registry, the CLI sends one anonymous request with the
            skill names, the agent ids and the CLI version, used for the install counts on this site. No paths, user names,
            IP addresses or machine ids are stored. It is off in CI and with <code>--no-telemetry</code>,
            <code>DO_NOT_TRACK=1</code> or <code>PANHA_SKILLS_TELEMETRY=0</code>.
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AGENTS, AGENT_IDS } from '#shared/agents'
import { DEFAULT_SKILLS_REPO, repoUrl, skillsCliCommand } from '#shared/registry'
import { SKILLS_SEO } from '#shared/skills'

definePageMeta({ layout: 'skills' })
useHead({
  title: `Docs · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'How to install Agent Skills with npx panha-skills, where Claude Code, Codex, Cursor, OpenCode, Copilot and Gemini CLI read skills, the SKILL.md format and the public API.' }],
})

const repo = useRuntimeConfig().public.skillsRepo || DEFAULT_SKILLS_REPO
const repoHref = repoUrl(repo)
const origin = ref('https://skill.nhebpanha.cyou')
onMounted(() => { origin.value = window.location.origin })

const SECTIONS = [
  { id: 'quick-start', label: 'Quick start' },
  { id: 'cli', label: 'CLI reference' },
  { id: 'agents', label: 'Agents' },
  { id: 'not-showing', label: 'Not showing up?' },
  { id: 'skill-format', label: 'SKILL.md format' },
  { id: 'publishing', label: 'Publishing' },
  { id: 'api', label: 'Public API' },
  { id: 'security', label: 'Security' },
  { id: 'telemetry', label: 'Install counts' },
]

const CLI = [
  { name: 'search', usage: 'search <words>', text: 'Finds skills whose name, title, tags, category or description match every word.', examples: ['npx panha-skills search nuxt dark mode'] },
  { name: 'list', usage: 'list [--installed]', text: 'Lists the registry by category, marking what you have installed. With --installed: the skills in this project and your home folder, their version, agents, and whether files changed or an update is out.', examples: ['npx panha-skills list', 'npx panha-skills list --installed'] },
  { name: 'info', usage: 'info <skill>', text: 'Description, metadata, files, where it is installed, install commands and the latest changelog entries.', examples: ['npx panha-skills info flutter-development'] },
  { name: 'add', usage: 'add <skill...>', text: 'Downloads the skills, validates them and writes them into each chosen agent\'s skills folder. Existing folders are only replaced when they are an unchanged earlier install, or after you confirm. Also accepts the skills.sh form: add owner/repo --skill name. With --live, a page on your computer draws each step as it runs: the download, the checks, and the folder each agent got.', examples: ['npx panha-skills add flutter-development nuxt-development', 'npx panha-skills add nuxt-development --live', 'npx panha-skills add image-processing --agent claude-code,cursor --global --yes'] },
  { name: 'update', usage: 'update [skill...]', text: 'Updates installed skills (this project, or --global) to the latest version, including same-version fixes. Skills you edited are only replaced after you confirm, or with --force.', examples: ['npx panha-skills update', 'npx panha-skills update flutter-development --global'] },
  { name: 'remove', usage: 'remove <skill...>', text: 'Deletes the skill folders and updates the lockfile. Folders you edited, or that panha-skills didn\'t install, need confirmation or --force.', examples: ['npx panha-skills remove flutter-development', 'npx panha-skills remove nuxt-development --agent cursor --yes'] },
  { name: 'agents', usage: 'agents', text: 'Shows every supported agent, its folders on this machine, and which ones are detected.', examples: ['npx panha-skills agents'] },
  { name: 'dashboard', usage: 'dashboard', text: 'Prints a link that shows your installed skills on this site\'s dashboard. The list is in the link\'s #fragment, so no server sees it until you save it.', examples: ['npx panha-skills dashboard'] },
]

const OPTIONS: [string, string][] = [
  ['-a, --agent <ids>', `Agents to install for, comma-separated: ${AGENT_IDS.join(', ')}, or all.`],
  ['-s, --skill <name>', 'A skill to add (same as naming it).'],
  ['-g, --global', 'Use your home folder (every project) instead of the current project.'],
  ['-y, --yes', 'Don\'t ask: use detected agents and defaults. Never overwrites changed files on its own.'],
  ['-f, --force', 'Replace or delete skill folders even when they have local changes.'],
  ['--repo <owner/name>', `Use another skills repository (default ${DEFAULT_SKILLS_REPO}).`],
  ['--ref <branch|tag>', 'Branch, tag or commit (default main).'],
  ['--live', 'With add: open a page that shows the install step by step. It runs on your computer only (127.0.0.1); BROWSER=none prints the link instead of opening it.'],
  ['--installed', 'With list: show installed skills.'],
  ['--json', 'Machine-readable output for search, list, info, agents and dashboard.'],
  ['--no-telemetry', 'Don\'t send the anonymous install count.'],
]

const ENV: [string, string][] = [
  ['PANHA_SKILLS_REPO', 'Default repository, same as --repo.'],
  ['PANHA_SKILLS_REF', 'Default branch or tag, same as --ref.'],
  ['PANHA_SKILLS_TELEMETRY=0', 'Turn off install counts.'],
  ['DO_NOT_TRACK=1', 'Turn off install counts (shared convention).'],
  ['NO_COLOR=1', 'Plain output without colors.'],
  ['PANHA_SKILLS_DEBUG=1', 'Print stack traces for unexpected errors.'],
]

const TREE = `skills/flutter-development/
├── SKILL.md          required: frontmatter + instructions
├── CHANGELOG.md      version history shown on the site
├── references/       detail the agent reads when needed
├── scripts/          helpers (never run by the CLI)
└── assets/           templates, images`

const FRONTMATTER = `---
name: flutter-development
description: Build Flutter apps with clean architecture, BLoC and Supabase. Use when creating or changing Flutter screens, state or tests.
license: MIT
metadata:
  version: "1.2.0"
  author: Nheb Panha
  category: Mobile Development
  tags: flutter, dart, bloc, supabase
---

# Flutter Development

## When to use
...`

const FIELDS: [string, string][] = [
  ['name', 'Required. 1-64 characters: lowercase letters, digits and single hyphens. Must match the folder name.'],
  ['description', 'Required, up to 1024 characters. What the skill does and when to use it; agents choose skills by it.'],
  ['license', 'Optional. A license name or a bundled file, e.g. MIT.'],
  ['compatibility', 'Optional, up to 500 characters. Environment requirements.'],
  ['metadata.version', 'Semantic version, e.g. 1.2.0. Raise it for every release.'],
  ['metadata.category / tags / author', 'Tags and author are shown on this site and used by search; tags are comma-separated. The category groups npx panha-skills list.'],
  ['metadata.featured', '"true" to feature it on the home page (curators can override).'],
]

const API: [string, string][] = [
  ['GET /api/registry', 'The whole registry: categories and every skill with its install command and stats.'],
  ['GET /api/skills', 'Skills. Query: q, category, tag, installable=1, sort (featured, popular, updated, name), page, pageSize. Total in X-Total-Count.'],
  ['GET /api/skills/<name>', 'One skill: rendered guide, files, changelog, related skills.'],
  ['GET /api/skills/<name>.md', 'The raw SKILL.md.'],
  ['GET /api/skills/categories', 'Categories and tags with counts.'],
]
</script>

<style scoped>
.docs section {
  @apply scroll-mt-24 border-b border-line pb-12 pt-2 last:border-0;
}
.docs section + section {
  @apply mt-12;
}
.docs h2 {
  @apply text-2xl font-semibold tracking-tight text-on-surface;
}
.docs h3 {
  @apply mt-10 scroll-mt-24 text-base font-semibold text-on-surface;
}
.docs h3 code {
  @apply text-[15px];
}
.docs p,
.docs li {
  @apply mt-4 leading-relaxed text-on-surface-variant;
}
.docs ul {
  @apply mt-4 list-disc space-y-1 pl-5;
}
.docs ul li {
  @apply mt-0;
}
.docs a {
  @apply font-medium text-primary hover:underline;
}
.docs :not(pre) > code {
  @apply rounded bg-surface px-1 py-0.5 font-mono text-[0.85em] text-on-surface ring-1 ring-line;
}
.docs pre {
  @apply mt-4 overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed;
}
.docs .steps {
  @apply mt-4 grid list-none gap-5 pl-0;
  counter-reset: step;
}
.docs .steps > li {
  @apply relative mt-0 pl-10;
  counter-increment: step;
}
.docs .steps > li::before {
  @apply absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary;
  content: counter(step);
}
.docs .steps > li > p {
  @apply mb-2 mt-0;
}
.docs .command {
  @apply scroll-mt-24;
}
.docs .command > p {
  @apply mb-3 mt-2;
}
.docs .table-wrap {
  @apply mt-4 overflow-x-auto rounded-xl border border-line;
}
.docs table {
  @apply w-full text-left text-sm;
}
.docs th {
  @apply bg-surface px-4 py-2.5 font-medium text-on-surface;
}
.docs td {
  @apply border-t border-line px-4 py-2.5 align-top text-on-surface-variant;
}
</style>
