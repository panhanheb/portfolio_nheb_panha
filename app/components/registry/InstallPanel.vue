<template>
  <aside class="bracketed border border-line bg-card" aria-labelledby="install-title">
    <!-- Title strip -->
    <div class="flex items-center justify-between gap-3 border-b border-line py-1.5 pl-4 pr-1.5">
      <h2 id="install-title" class="docs-label"><span aria-hidden="true">// </span>install</h2>
      <RegistryFavoriteButton :slug="skill.slug" :label="skill.title" :count="skill.favorites" />
    </div>

    <!-- Method tabs -->
    <div class="border-b border-line p-3">
      <div role="tablist" aria-label="Install method" class="sk-seg !flex w-full">
        <button
          v-for="t in tabs"
          :id="`install-tab-${t.id}`"
          :key="t.id"
          role="tab"
          type="button"
          class="min-w-0 flex-auto truncate !px-2"
          :aria-selected="tab === t.id"
          :aria-controls="`install-panel-${t.id}`"
          :tabindex="tab === t.id ? 0 : -1"
          @click="tab = t.id"
          @keydown.right.prevent="move(1)"
          @keydown.left.prevent="move(-1)"
        >
          {{ t.label }}
        </button>
      </div>
    </div>

    <!-- 01 install -->
    <div :id="`install-panel-${tab}`" role="tabpanel" :aria-labelledby="`install-tab-${tab}`" class="p-4">
      <p class="docs-label flex items-center gap-2" aria-hidden="true">
        <span class="text-on-surface">01</span>
        <span>install</span>
        <span class="h-px flex-1 border-t border-dotted border-on-surface-variant/40"></span>
        <span>{{ toolLabel }}</span>
      </p>

      <!-- Manual only: the command differs on Windows (the npx commands are the same everywhere). -->
      <div v-if="tab === 'manual'" role="group" aria-label="Your computer" class="sk-seg mt-3 !flex w-full">
        <button
          v-for="s in SYSTEMS"
          :key="s.id"
          type="button"
          class="min-w-0 flex-1 truncate !px-2"
          :aria-pressed="system === s.id"
          @click="system = s.id"
        >
          {{ s.label }}
        </button>
      </div>

      <RegistryCommandLine class="mt-3" :command="command" />

      <!-- Options: the agent, and every project (global) or this one -->
      <div class="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <label class="sr-only" :for="AGENT_SELECT[tab]">Agent</label>
        <div class="relative min-w-0">
          <select
            :id="AGENT_SELECT[tab]"
            v-model="agentFor[tab]"
            class="h-8 w-full appearance-none truncate border border-line bg-background py-0 pl-2.5 pr-7 font-mono text-[12px] text-on-surface transition-colors hover:border-on-surface/30 focus:border-on-surface/50 focus:outline-none focus:ring-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-surface"
          >
            <option v-if="tab === 'panha'" value="">Detect my agents</option>
            <option v-for="a in AGENTS" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
          <span class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-on-surface-variant" aria-hidden="true">▼</span>
        </div>
        <label
          class="flex h-8 cursor-pointer select-none items-center gap-2 border border-line bg-background px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] transition-colors hover:border-on-surface/30 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-on-surface"
          :class="globalFor[tab] ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
        >
          <input v-model="globalFor[tab]" type="checkbox" class="sr-only" />
          <span class="flex h-3 w-3 items-center justify-center border border-current" aria-hidden="true">
            <span class="h-1.5 w-1.5 bg-current" :class="{ invisible: !globalFor[tab] }"></span>
          </span>
          All projects
        </label>
      </div>

      <p v-if="tab === 'panha'" class="mt-3 text-xs leading-relaxed text-on-surface-variant">
        Downloads every file of the skill, checks it, and asks before replacing anything you changed.
        <NuxtLink to="/docs#cli" class="font-mono text-on-surface underline decoration-on-surface/30 underline-offset-2 transition-colors hover:decoration-on-surface">CLI docs →</NuxtLink>
      </p>
      <p v-else-if="tab === 'skills'" class="mt-3 text-xs leading-relaxed text-on-surface-variant">
        The open <code class="font-mono text-on-surface">skills</code> CLI from skills.sh reads the same GitHub repository. Keep
        <code class="font-mono text-on-surface">-a</code>: without it, it reuses the agents you picked last time, and Claude Code only reads
        <code class="font-mono text-on-surface">.claude/skills</code>.
      </p>
      <p v-else class="mt-3 text-xs leading-relaxed text-on-surface-variant">
        Saves SKILL.md to <code class="font-mono text-on-surface [overflow-wrap:anywhere]">{{ manualPathLabel }}</code> ({{ manualShells }}).
        <template v-if="extraFiles">
          This skill has {{ extraFiles }} more file{{ extraFiles === 1 ? '' : 's' }}:
          <a v-if="skill.repoUrl" :href="skill.repoUrl" target="_blank" rel="noopener" class="text-on-surface underline decoration-on-surface/30 underline-offset-2 transition-colors hover:decoration-on-surface">get the folder on GitHub</a>
          <template v-else>use the CLI to get them</template>.
        </template>
      </p>
      <p v-if="tab !== 'manual' && system === 'windows'" class="mt-2 text-xs leading-relaxed text-on-surface-variant">
        Windows PowerShell says running scripts is disabled? Type <code class="font-mono text-on-surface">npx.cmd</code> instead of
        <code class="font-mono text-on-surface">npx</code>.
      </p>
    </div>

    <!-- 02 file -->
    <div class="border-t border-line p-4">
      <p class="docs-label flex items-center gap-2" aria-hidden="true">
        <span class="text-on-surface">02</span>
        <span>file</span>
        <span class="h-px flex-1 border-t border-dotted border-on-surface-variant/40"></span>
        <span class="normal-case">SKILL.md</span>
      </p>
      <div class="mt-3 grid grid-cols-2 border border-line">
        <button type="button" class="flex min-w-0 items-center gap-2 px-3 py-2.5 text-left font-mono text-[12px] text-on-surface transition-colors hover:bg-fill" @click="copyFile">
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">{{ copied === 'file' ? 'check' : 'content_copy' }}</span>
          <span class="truncate">{{ copied === 'file' ? 'Copied' : 'Copy SKILL.md' }}</span>
        </button>
        <a :href="downloadHref" download="SKILL.md" rel="nofollow" class="flex min-w-0 items-center gap-2 border-l border-line px-3 py-2.5 font-mono text-[12px] text-on-surface transition-colors hover:bg-fill">
          <span class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">download</span>
          <span class="truncate">Download</span>
        </a>
        <a v-if="skill.repoUrl" :href="skill.repoUrl" target="_blank" rel="noopener" class="col-span-2 flex items-center gap-2 border-t border-line px-3 py-2.5 font-mono text-[12px] text-on-surface transition-colors hover:bg-fill">
          <svg viewBox="0 0 16 16" class="mx-px h-3.5 w-3.5 text-on-surface-variant" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
          <span class="flex-1">View on GitHub</span>
          <span class="text-on-surface-variant" aria-hidden="true">↗</span>
        </a>
      </div>
    </div>

    <!-- Stats -->
    <dl class="grid grid-cols-3 border-t border-line">
      <div class="min-w-0 px-4 py-3">
        <dt class="docs-label">Installs</dt>
        <dd class="mt-1 font-mono text-[15px] font-medium tabular-nums text-on-surface">{{ skill.installs === null ? '–' : compact(skill.installs) }}</dd>
      </div>
      <div class="min-w-0 border-l border-line px-4 py-3">
        <dt class="docs-label truncate">This week</dt>
        <dd class="mt-1 font-mono text-[15px] font-medium tabular-nums text-on-surface">{{ skill.installsWeek === null ? '–' : compact(skill.installsWeek) }}</dd>
      </div>
      <div class="min-w-0 border-l border-line px-4 py-3">
        <dt class="docs-label">License</dt>
        <dd class="mt-1 truncate font-mono text-[15px] font-medium text-on-surface" :title="skill.license ?? undefined">{{ skill.license ?? '–' }}</dd>
      </div>
    </dl>
    <p class="sr-only" aria-live="polite">{{ copied === 'file' ? 'SKILL.md copied to the clipboard' : '' }}</p>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { AGENTS, agentDirLabel } from '#shared/agents'
import { DEFAULT_INSTALL_AGENT, DEFAULT_SKILLS_REPO, installCommands, skillsCliCommand } from '#shared/registry'
import type { SkillDetail } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useClipboard } from '~/composables/useClipboard'

/**
 * "Install" box of a skill page: the panha-skills command (with agent and scope options),
 * the skills.sh command (always with -a <agent>), or a manual curl per agent and computer
 * (macOS/Linux or Windows); plus Copy / Download, GitHub and stats.
 */
const props = defineProps<{ skill: SkillDetail }>()
const { markdownUrl, downloadUrl } = useAgentSkills()
const { copied, copy } = useClipboard()

type Tab = 'panha' | 'skills' | 'manual'
const tabs = computed<{ id: Tab; label: string }[]>(() => props.skill.installable
  ? [{ id: 'panha', label: 'panha-skills' }, { id: 'skills', label: 'skills CLI' }, { id: 'manual', label: 'Manual' }]
  : [{ id: 'manual', label: 'Manual' }])
const tab = ref<Tab>(props.skill.installable ? 'panha' : 'manual')
watch(() => props.skill.slug, () => { tab.value = props.skill.installable ? 'panha' : 'manual' })

/** The tool each method runs (right of "01 install"), and the id of its agent select. */
const TAB_TOOL: Record<Tab, string> = { panha: 'npx', skills: 'skills.sh', manual: 'curl' }
const AGENT_SELECT: Record<Tab, string> = { panha: 'install-agent', skills: 'skills-agent', manual: 'manual-agent' }

const move = (step: number) => {
  const ids = tabs.value.map(t => t.id)
  tab.value = ids[(ids.indexOf(tab.value) + step + ids.length) % ids.length]!
  document.getElementById(`install-tab-${tab.value}`)?.focus()
}

/** The reader's computer: picks the manual command, and shows the npx.cmd tip on Windows. */
type System = 'unix' | 'windows'
const SYSTEMS: { id: System; label: string }[] = [{ id: 'unix', label: 'macOS · Linux' }, { id: 'windows', label: 'Windows' }]
const system = ref<System>('unix')
const isWindows = () => {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  return /^win/i.test(nav.userAgentData?.platform || nav.platform || '') || /Windows/.test(nav.userAgent)
}

const origin = ref('')
onMounted(() => {
  origin.value = window.location.origin
  if (isWindows()) system.value = 'windows'
})

const toolLabel = computed(() => (tab.value === 'manual' && system.value === 'windows' ? 'curl.exe' : TAB_TOOL[tab.value]))

const downloadHref = computed(() => downloadUrl(props.skill.slug))
const commands = computed(() => installCommands({
  slug: props.skill.slug,
  repo: props.skill.repo ?? DEFAULT_SKILLS_REPO,
  installable: props.skill.installable,
  downloadUrl: `${origin.value}${downloadHref.value}`,
}))

// Each method keeps its own choices ("" = let panha-skills detect the agents).
const agentFor = reactive<Record<Tab, string>>({ panha: '', skills: DEFAULT_INSTALL_AGENT, manual: DEFAULT_INSTALL_AGENT })
const globalFor = reactive<Record<Tab, boolean>>({ panha: false, skills: false, manual: false })

const panhaCommand = computed(() =>
  [commands.value.panha, agentFor.panha && `--agent ${agentFor.panha}`, globalFor.panha && '--global'].filter(Boolean).join(' '))

const skillsCommand = computed(() =>
  skillsCliCommand(props.skill.repo ?? DEFAULT_SKILLS_REPO, props.skill.slug, { agent: agentFor.skills, global: globalFor.skills }))

const manualPath = computed(() => {
  const a = AGENTS.find(x => x.id === agentFor.manual) ?? AGENTS[0]!
  return `${agentDirLabel(a, globalFor.manual ? 'global' : 'project')}/${props.skill.slug}/SKILL.md`
})
/**
 * macOS, Linux, Git Bash: plain curl, and the shell expands "~".
 * Windows: PowerShell 5.1 turns `curl` into Invoke-WebRequest (which rejects these options), and
 * neither PowerShell nor cmd expands "~" for a program (cmd made a folder named "~"). So name
 * curl.exe, which comes with Windows 10 and 11, and use $HOME (PowerShell) for "All projects".
 */
const curlCommand = computed(() => {
  const url = `${origin.value}${downloadHref.value}`
  if (system.value === 'unix') return `curl --create-dirs -fsSL ${url} -o ${manualPath.value}`
  const target = manualPath.value.startsWith('~/') ? `"$HOME/${manualPath.value.slice(2)}"` : manualPath.value
  return `curl.exe --create-dirs -fsSL ${url} -o ${target}`
})
const manualPathLabel = computed(() => (system.value === 'windows'
  ? manualPath.value.replace(/^~\//, '%USERPROFILE%/').replace(/\//g, '\\')
  : manualPath.value))
/** Where the manual command runs ($HOME is PowerShell only). */
const manualShells = computed(() => (system.value === 'unix'
  ? 'macOS, Linux, Git Bash'
  : `${globalFor.manual ? 'PowerShell' : 'PowerShell or Command Prompt'}; curl.exe comes with Windows 10 and 11`))
const extraFiles = computed(() => Math.max(0, props.skill.files.length - 1))

const command = computed(() => (tab.value === 'panha' ? panhaCommand.value : tab.value === 'skills' ? skillsCommand.value : curlCommand.value))

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : n.toLocaleString('en'))

// Fetched ahead, so Copy works inside the click (some browsers only allow clipboard writes there).
const fileText = ref<string | null>(null)
const fetchFile = () => $fetch<string>(markdownUrl(props.skill.slug), { responseType: 'text' })
watch(() => props.skill.slug, () => {
  fileText.value = null
  if (import.meta.client) fetchFile().then(t => { fileText.value = t }).catch(() => {})
}, { immediate: true })

const copyFile = async () => {
  const text = fileText.value ?? (await fetchFile().catch(() => null))
  if (text) await copy(text, 'file')
}
</script>
