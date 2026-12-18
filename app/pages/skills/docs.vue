<template>
  <div>
    <SkillsPageHeader eyebrow="Documentation" title="Install, use and publish Agent Skills" lead="The panha-skills CLI, where each agent reads skills, the SKILL.md format, and the public API.">
      <RegistryReadout :items="READOUTS" />
    </SkillsPageHeader>

    <div class="relative">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <div class="container-page grid gap-10 pb-24 pt-10 sm:pt-12 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14 lg:pt-14">
        <!-- Contents: 01 Quick start ······ start -->
        <aside class="min-w-0">
          <div class="lg:sticky lg:top-24">
            <nav class="bracketed border border-line bg-card" aria-label="On this page">
              <div class="flex items-center justify-between border-b border-line px-3 py-2.5">
                <span class="docs-label">// contents</span>
                <span class="docs-label tabular-nums text-on-surface" aria-hidden="true">{{ pad(activeIndex + 1) }} / {{ pad(SECTIONS.length) }}</span>
              </div>
              <ol class="py-1.5 text-[13px]">
                <li v-for="(s, i) in SECTIONS" :key="s.id">
                  <a
                    :href="`#${s.id}`"
                    class="relative flex items-baseline gap-2.5 px-3 py-1.5 transition-colors"
                    :class="active === s.id
                      ? 'bg-fill font-medium text-on-surface before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary'
                      : 'text-on-surface-variant hover:bg-fill/50 hover:text-on-surface'"
                    :aria-current="active === s.id ? 'location' : undefined"
                  >
                    <span class="w-5 shrink-0 font-mono text-[10.5px] tabular-nums" :class="active === s.id ? 'text-on-surface' : 'text-on-surface-variant/60'">{{ pad(i + 1) }}</span>
                    <span class="shrink-0">{{ s.label }}</span>
                    <span class="min-w-3 flex-1 border-b border-dotted border-on-surface-variant/40" aria-hidden="true"></span>
                    <span class="shrink-0 font-mono text-[10.5px] text-on-surface-variant/70">{{ s.tag }}</span>
                  </a>
                </li>
              </ol>
            </nav>
          </div>
        </aside>

        <div class="manual min-w-0">
          <!-- Quick start -->
          <section id="quick-start" aria-labelledby="h-quick-start">
            <ManualHead id="quick-start" title="Quick start" />
            <p>
              You need Node.js 18 or newer, on macOS, Linux or Windows. Nothing to install first: <code>npx</code> runs the latest
              CLI. If Windows PowerShell says running scripts is disabled, type <code>npx.cmd</code> instead of <code>npx</code>.
            </p>
            <ol class="steps">
              <li>
                <p>Find a skill, on this site or in your terminal:</p>
                <ManualCommand :commands="['npx panha-skills search flutter']" />
              </li>
              <li>
                <p>Install it from your project's folder. The CLI finds the agents you use and asks where to put the skill:</p>
                <ManualCommand :commands="['npx panha-skills add flutter-development']" />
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
            <ManualCommand class="mt-4" label="skills cli" :commands="[skillsCliCommand(repo, 'flutter-development')]" />
          </section>

          <!-- CLI -->
          <section id="cli" aria-labelledby="h-cli">
            <ManualHead id="cli" title="CLI reference" />
            <p>
              <code>panha-skills</code> has no dependencies and never runs anything it downloads. Every command takes
              <code>--help</code>. Exit codes: <code>0</code> success, <code>1</code> failure, <code>2</code> wrong usage,
              <code>130</code> cancelled.
            </p>

            <div class="bracketed mt-6 border border-line bg-card">
              <div class="flex items-center justify-between px-4 py-2.5">
                <span class="docs-label">// commands</span>
                <span class="docs-label tabular-nums">{{ pad(CLI.length) }}</span>
              </div>
              <article
                v-for="(cmd, i) in CLI"
                :id="`cli-${cmd.name}`"
                :key="cmd.name"
                class="grid border-t border-line md:grid-cols-[10rem_minmax(0,1fr)]"
              >
                <div class="flex items-baseline gap-3 px-4 pt-4 md:block md:border-r md:border-line md:py-5">
                  <p class="docs-label tabular-nums">{{ pad(i + 1) }}</p>
                  <h3 class="font-mono text-[15px] font-semibold text-on-surface md:mt-1.5">{{ cmd.name }}</h3>
                </div>
                <div class="min-w-0 px-4 pb-5 pt-2.5 md:py-5">
                  <p class="font-mono text-[12.5px] text-on-surface [overflow-wrap:anywhere]">
                    <span class="docs-label mr-2">usage</span><span class="text-on-surface-variant">panha-skills </span>{{ cmd.usage }}
                  </p>
                  <p class="mt-2.5 text-sm leading-relaxed text-on-surface-variant">{{ cmd.text }}</p>
                  <ManualCommand class="mt-4" :label="cmd.examples.length > 1 ? 'examples' : 'example'" :commands="cmd.examples" />
                </div>
              </article>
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
            <ManualHead id="agents" title="Where each agent reads skills" />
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
                      <span v-if="a.globalDir.env" class="mt-1 block text-xs text-on-surface-variant">or <code>${{ a.globalDir.env.name }}/{{ a.globalDir.env.subdir }}</code></span>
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
            <ManualHead id="not-showing" title="The agent doesn't see the skill" />
            <ol class="checks bracketed">
              <li>
                <p class="check-title"><span class="docs-label">01</span><strong>Start a new session.</strong></p>
                <p>
                  Agents read their skills folders when a session starts. In Claude Code,
                  <code>/skills</code> lists the skills it loaded.
                </p>
              </li>
              <li>
                <p class="check-title"><span class="docs-label">02</span><strong>Check the folder.</strong></p>
                <p>
                  Each agent reads only its own folders (table above). Claude Code reads
                  <code>.claude/skills</code> in the project and <code>~/.claude/skills</code>, never <code>.agents/skills</code>.
                  <code>npx panha-skills list --installed</code> shows where each skill is and which agents read it.
                </p>
              </li>
              <li>
                <p class="check-title"><span class="docs-label">03</span><strong>Name the agent with the <code>skills</code> CLI.</strong></p>
                <p>
                  Without <code>-a</code>,
                  <code>npx skills add</code> installs for the agents you picked last time, in any project. If Claude Code wasn't
                  one of them, the skill only lands in <code>.agents/skills</code>. Install it again for Claude Code:
                </p>
              </li>
            </ol>
            <ManualCommand class="mt-4" label="skills cli · claude code" :commands="[skillsCliCommand(repo, 'nuxt-development', { global: true })]" />
            <p>
              A project install (no <code>-g</code>) is only seen in that project: start the agent from the project's root folder.
            </p>
          </section>

          <!-- Format -->
          <section id="skill-format" aria-labelledby="h-format">
            <ManualHead id="skill-format" heading-id="h-format" title="The SKILL.md format" />
            <p>
              A skill is a folder with a <code>SKILL.md</code>: YAML frontmatter, then Markdown instructions. Optional
              folders hold detail the agent reads only when needed.
            </p>

            <figure class="code-surface mt-5">
              <figcaption class="flex items-center justify-between border-b border-white/10 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <span>tree</span><span class="normal-case tracking-normal">skills/flutter-development/</span>
              </figcaption>
              <pre class="overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-relaxed"><code><template v-for="(line, i) in TREE_LINES" :key="i"><span v-for="(tok, j) in line" :key="j" :class="tok.c">{{ tok.t }}</span>{{ i < TREE_LINES.length - 1 ? '\n' : '' }}</template></code></pre>
            </figure>

            <figure class="code-surface mt-4">
              <figcaption class="flex items-stretch border-b border-white/10 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <span class="flex min-w-0 flex-1 items-center gap-2 px-4 py-2">
                  <span class="truncate normal-case tracking-normal"><span class="text-zinc-500">skills/flutter-development/</span><span class="text-zinc-200">SKILL.md</span></span>
                  <span class="ml-auto hidden shrink-0 sm:inline">yaml + markdown</span>
                </span>
                <button
                  type="button"
                  class="shrink-0 border-l border-white/10 px-4 font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                  :aria-label="copied === 'skill-md' ? 'Copied' : 'Copy the SKILL.md example'"
                  @click="copy(FRONTMATTER, 'skill-md')"
                >
                  {{ copied === 'skill-md' ? 'OK' : 'copy' }}
                </button>
              </figcaption>
              <pre class="whitespace-pre-wrap px-4 py-3.5 font-mono text-[12.5px] leading-relaxed [overflow-wrap:anywhere]"><code><template v-for="(line, i) in FRONTMATTER_LINES" :key="i"><span v-for="(tok, j) in line" :key="j" :class="tok.c">{{ tok.t }}</span>{{ i < FRONTMATTER_LINES.length - 1 ? '\n' : '' }}</template></code></pre>
            </figure>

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
            <ManualHead id="publishing" title="Publishing a skill" />
            <ol class="steps">
              <li><p>Fork <a :href="repoHref" target="_blank" rel="noopener">{{ repo }}</a> and add <code>skills/&lt;name&gt;/SKILL.md</code> (plus a <code>CHANGELOG.md</code>).</p></li>
              <li>
                <p>Check it locally. This validates every skill and rebuilds <code>registry/skills.json</code>:</p>
                <ManualCommand :commands="['npm run check']" />
              </li>
              <li><p>Open a pull request. CI runs the same checks; after the merge it rebuilds the index, and the skill appears here within a minute.</p></li>
            </ol>
            <p>To ship a new version, raise <code>metadata.version</code> and add a <code>## [x.y.z] - YYYY-MM-DD</code> section to the changelog. Installed copies pick it up with <code>npx panha-skills update</code>.</p>
          </section>

          <!-- API -->
          <section id="api" aria-labelledby="h-api">
            <ManualHead id="api" title="Public API" />
            <p>Read-only JSON, no key needed, rate limited per IP. Responses are cached for about a minute.</p>
            <div class="table-wrap">
              <table>
                <thead><tr><th scope="col">Endpoint</th><th scope="col">Returns</th></tr></thead>
                <tbody>
                  <tr v-for="e in API" :key="e[0]">
                    <td><code><span class="method">{{ e[0].split(' ')[0] }}</span> {{ e[0].split(' ').slice(1).join(' ') }}</code></td>
                    <td>{{ e[1] }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ManualCommand class="mt-4" label="example" :commands="[`curl -s '${origin}/api/skills?q=flutter&sort=popular&page=1&pageSize=12'`]" />
          </section>

          <!-- Security -->
          <section id="security" aria-labelledby="h-security">
            <ManualHead id="security" title="Security" />
            <ul class="sk-grid bracketed mt-6 sm:grid-cols-2">
              <li><span class="docs-label">01</span><p>Skills are instructions for your agent. Read a skill before you install it, the same as any code you add.</p></li>
              <li><span class="docs-label">02</span><p>The CLI copies files and never runs them. Files in <code>scripts/</code> are flagged; review them before letting an agent run them.</p></li>
              <li><span class="docs-label">03</span><p><code>--live</code> serves its page from your computer only (<code>127.0.0.1</code>), behind a random link, and only shows the install: it can't change anything. It stops when the command ends.</p></li>
              <li><span class="docs-label">04</span><p>Downloads come straight from GitHub. Every path is checked: no <code>..</code>, absolute paths, links, hidden files or unknown file types, with size limits per file and per skill.</p></li>
              <li><span class="docs-label">05</span><p>Skill folders are only written inside an agent's skills folder, through a temporary folder, so a failed install leaves nothing half-written. Symbolic links are never followed.</p></li>
              <li><span class="docs-label">06</span><p>Every <code>SKILL.md</code> is validated (frontmatter, name, description, version) in CI, on this site and again by the CLI.</p></li>
            </ul>
            <p>Found a problem? Open an issue on <a :href="`${repoHref}/issues`" target="_blank" rel="noopener">GitHub</a>.</p>
          </section>

          <!-- Telemetry -->
          <section id="telemetry" aria-labelledby="h-telemetry">
            <ManualHead id="telemetry" title="Install counts" />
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
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, type PropType } from 'vue'
import { AGENTS, AGENT_IDS } from '#shared/agents'
import { CLI_PACKAGE, DEFAULT_SKILLS_REPO, repoUrl, skillsCliCommand } from '#shared/registry'
import { SKILLS_SEO } from '#shared/skills'
import { useClipboard } from '~/composables/useClipboard'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

definePageMeta({ layout: 'skills' })
useHead({
  title: `Docs · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'How to install Agent Skills with npx panha-skills, where Claude Code, Codex, Cursor, OpenCode, Copilot and Gemini CLI read skills, the SKILL.md format and the public API.' }],
})

const repo = useRuntimeConfig().public.skillsRepo || DEFAULT_SKILLS_REPO
const repoHref = repoUrl(repo)
const origin = ref('https://skill.nhebpanha.cyou')
onMounted(() => { origin.value = window.location.origin })

const pad = (n: number) => String(n).padStart(2, '0')
const { copied, copy } = useClipboard(2000)

/** `tag` is the section's label: "// cli", and the right column of the contents. */
const SECTIONS = [
  { id: 'quick-start', label: 'Quick start', tag: 'start' },
  { id: 'cli', label: 'CLI reference', tag: 'cli' },
  { id: 'agents', label: 'Agents', tag: 'agents' },
  { id: 'not-showing', label: 'Not showing up?', tag: 'debug' },
  { id: 'skill-format', label: 'SKILL.md format', tag: 'skill.md' },
  { id: 'publishing', label: 'Publishing', tag: 'publish' },
  { id: 'api', label: 'Public API', tag: 'api' },
  { id: 'security', label: 'Security', tag: 'security' },
  { id: 'telemetry', label: 'Install counts', tag: 'telemetry' },
]

/** A section's head: "// cli ----- 02 / 09", then the numbered h2 (id h-<section>). */
const ManualHead = defineComponent({
  props: {
    id: { type: String, required: true },
    title: { type: String, required: true },
    headingId: { type: String, default: '' },
  },
  setup(props) {
    return () => {
      const i = SECTIONS.findIndex(s => s.id === props.id)
      const n = pad(i + 1)
      return h('div', { class: 'mb-1' }, [
        h('div', { class: 'flex items-center gap-3', 'aria-hidden': 'true' }, [
          h('span', { class: 'docs-label' }, `// ${SECTIONS[i]?.tag ?? props.id}`),
          h('span', { class: 'sk-dash h-px flex-1' }),
          h('span', { class: 'docs-label tabular-nums' }, `${n} / ${pad(SECTIONS.length)}`),
        ]),
        h('h2', { id: props.headingId || `h-${props.id}`, class: 'mt-4 flex items-baseline gap-3 text-2xl font-semibold tracking-tight text-on-surface sm:text-[1.75rem]' }, [
          h('span', { class: 'font-mono text-[13px] font-medium tracking-normal text-on-surface-variant/70', 'aria-hidden': 'true' }, n),
          h('span', props.title),
        ]),
      ])
    }
  },
})

/** Commands on a dark strip: "$ npx panha-skills add x", each line with a copy cell. */
const ManualCommand = defineComponent({
  props: {
    commands: { type: Array as PropType<string[]>, required: true },
    label: { type: String, default: '' },
  },
  setup(props) {
    return () => h('div', { class: 'code-surface' }, [
      props.label
        ? h('p', { class: 'border-b border-white/10 px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-500' }, props.label)
        : null,
      ...props.commands.map((command, i) => h('div', { key: command, class: ['flex items-stretch', i ? 'border-t border-white/10' : ''] }, [
        h('div', { class: 'flex min-w-0 flex-1 gap-2 px-4 py-2.5 font-mono text-[12.5px] leading-relaxed' }, [
          h('span', { class: 'select-none text-zinc-500', 'aria-hidden': 'true' }, '$'),
          h('code', { class: 'min-w-0 flex-1 whitespace-pre-wrap text-zinc-200 [font-variant-ligatures:none] [overflow-wrap:anywhere]' }, command),
        ]),
        h('button', {
          type: 'button',
          class: 'shrink-0 border-l border-white/10 px-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white',
          'aria-label': copied.value === command ? 'Copied' : `Copy: ${command}`,
          onClick: () => copy(command, command),
        }, copied.value === command ? 'OK' : 'copy'),
      ])),
      h('span', { class: 'sr-only', 'aria-live': 'polite' }, props.commands.includes(copied.value ?? '') ? 'Copied to the clipboard' : ''),
    ])
  },
})

// The contents mark the section at the top of the window.
const active = ref(SECTIONS[0]!.id)
const activeIndex = computed(() => Math.max(0, SECTIONS.findIndex(s => s.id === active.value)))
let frame = 0
const spy = () => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    let id = SECTIONS[0]!.id
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id)
      if (el && el.getBoundingClientRect().top <= 140) id = s.id
    }
    active.value = id
  })
}
onMounted(() => {
  window.addEventListener('scroll', spy, { passive: true })
  spy()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', spy)
  cancelAnimationFrame(frame)
})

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

// The two code panes, split into colored pieces (the text stays the same).
interface Token { t: string; c: string }
const TREE_LINES: Token[][] = TREE.split('\n').map((line) => {
  const m = /^([│├└─\s]*)(\S+)(\s*)(.*)$/.exec(line)
  if (!m) return [{ t: line, c: 'text-zinc-300' }]
  return [{ t: m[1]!, c: 'text-zinc-600' }, { t: m[2]!, c: 'text-zinc-100' }, { t: m[3]!, c: '' }, { t: m[4]!, c: 'text-zinc-500' }]
})
const FRONTMATTER_LINES: Token[][] = FRONTMATTER.split('\n').map((line) => {
  if (line === '---' || line === '...') return [{ t: line, c: 'text-zinc-600' }]
  if (line.startsWith('#')) return [{ t: line, c: 'font-semibold text-zinc-100' }]
  const m = /^(\s*[\w.-]+)(:)(.*)$/.exec(line)
  if (m) return [{ t: m[1]!, c: 'text-zinc-100' }, { t: m[2]!, c: 'text-zinc-600' }, { t: m[3]!, c: 'text-zinc-400' }]
  return [{ t: line, c: 'text-zinc-400' }]
})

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

const READOUTS: ReadoutItem[] = [
  { label: 'cli', value: CLI_PACKAGE },
  { label: 'commands', value: pad(CLI.length) },
  { label: 'agents', value: pad(AGENTS.filter(a => a.id !== 'universal').length) },
  { label: 'endpoints', value: pad(API.length) },
]
</script>

<style scoped>
/* Sections: a dashed label rule on top (ManualHead), numbered h2s, a readable measure. */
.manual > section {
  @apply pb-14;
}
.manual > section:last-child {
  @apply pb-0;
}
.manual section > h3 {
  @apply mt-10 flex items-center gap-2.5 text-base font-semibold text-on-surface;
}
.manual section > h3::before {
  content: '';
  @apply inline-block h-1.5 w-1.5 shrink-0 bg-on-surface;
}
.manual section > p,
.manual .steps > li > p,
.manual .checks p {
  @apply mt-4 max-w-[46rem] leading-relaxed text-on-surface-variant;
}
.manual strong {
  @apply font-semibold text-on-surface;
}
.manual a {
  @apply font-medium text-on-surface underline decoration-on-surface-variant/40 decoration-1 underline-offset-[3px] transition-colors hover:decoration-on-surface;
}
/* "--agent" stays two hyphens (no ligatures) in every code span. */
.manual code {
  font-variant-ligatures: none;
}
.manual :not(pre) > code {
  @apply border border-line bg-surface px-1 py-px font-mono text-[0.84em] text-on-surface;
  overflow-wrap: anywhere;
}

/* Steps: square mono markers (01, 02…) joined by a dashed line. */
.manual .steps {
  @apply mt-5 grid gap-6;
  counter-reset: step;
}
.manual .steps > li {
  @apply relative pl-11;
  counter-increment: step;
}
.manual .steps > li::before {
  content: counter(step, decimal-leading-zero);
  @apply absolute left-0 top-0 flex h-7 w-7 items-center justify-center border border-line bg-card font-mono text-[11px] font-medium text-on-surface;
}
.manual .steps > li:not(:last-child)::after {
  content: '';
  @apply absolute -bottom-6 left-[13.5px] top-7 border-l border-dashed border-line;
}
.manual .steps > li > p {
  @apply mb-3 mt-0 pt-0.5;
}

/* Checks (troubleshooting): numbered rows in a framed panel. */
.manual .checks {
  @apply mt-6 border border-line bg-card;
}
.manual .checks > li {
  @apply grid gap-1.5 px-4 py-4 sm:px-5 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-6;
}
.manual .checks > li + li {
  @apply border-t border-line;
}
.manual .checks .check-title {
  @apply mt-0 flex items-baseline gap-3;
}
.manual .checks .check-title + p {
  @apply mt-0 text-sm;
}

/* Security: numbered cells in a hairline grid. */
.manual .sk-grid > li {
  @apply p-5;
}
.manual .sk-grid > li > p {
  @apply mt-2 text-sm leading-relaxed text-on-surface-variant;
}

/* Tables: hairline cells, mono uppercase headers, the first column in mono. */
.manual .table-wrap {
  @apply mt-5 overflow-x-auto border border-line bg-card;
}
.manual table {
  @apply w-full border-collapse text-left text-sm;
}
.manual th {
  @apply whitespace-nowrap border-b border-r border-line bg-surface px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-on-surface-variant;
}
.manual th code {
  @apply border-0 bg-transparent p-0 text-[11px] normal-case tracking-normal text-on-surface-variant;
}
.manual td {
  @apply border-b border-r border-line px-4 py-2.5 align-top leading-relaxed text-on-surface-variant;
}
.manual th:last-child,
.manual td:last-child {
  @apply border-r-0;
}
.manual tbody tr:last-child td {
  @apply border-b-0;
}
.manual td:first-child {
  @apply text-on-surface;
}
.manual td code {
  @apply border-0 bg-transparent p-0 text-[12.5px] text-on-surface md:whitespace-nowrap;
  overflow-wrap: normal;
}
.manual td .block code {
  @apply text-[11.5px] text-on-surface-variant;
}
.manual td code .method {
  @apply mr-1 border border-line px-1 text-[10.5px] font-medium tracking-[0.06em] text-on-surface-variant;
}
</style>
