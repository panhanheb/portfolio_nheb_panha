<template>
  <aside class="glass rounded-2xl p-5 shadow-sm shadow-black/5" aria-labelledby="install-title">
    <div class="flex items-center justify-between gap-3">
      <h2 id="install-title" class="text-sm font-semibold text-on-surface">Install</h2>
      <RegistryFavoriteButton :slug="skill.slug" :label="skill.title" :count="skill.favorites" />
    </div>

    <!-- Method tabs -->
    <div role="tablist" aria-label="Install method" class="mt-4 grid rounded-lg border border-line bg-surface p-1 text-xs font-medium" :class="tabs.length === 3 ? 'grid-cols-3' : tabs.length === 2 ? 'grid-cols-2' : 'grid-cols-1'">
      <button
        v-for="t in tabs"
        :id="`install-tab-${t.id}`"
        :key="t.id"
        role="tab"
        type="button"
        class="rounded-md px-2 py-1.5 transition-colors"
        :class="tab === t.id ? 'bg-background text-on-surface shadow-sm ring-1 ring-line' : 'text-on-surface-variant hover:text-on-surface'"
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

    <div :id="`install-panel-${tab}`" role="tabpanel" :aria-labelledby="`install-tab-${tab}`" class="mt-4">
      <!-- panha-skills -->
      <template v-if="tab === 'panha'">
        <RegistryCommandLine :command="panhaCommand" />
        <div class="mt-3 grid grid-cols-[1fr_auto] items-center gap-2">
          <label class="sr-only" for="install-agent">Agent</label>
          <select id="install-agent" v-model="agent" class="input !py-1.5 !text-xs">
            <option value="">Detect my agents</option>
            <option v-for="a in AGENTS" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
          <label class="inline-flex cursor-pointer select-none items-center gap-1.5 text-xs text-on-surface-variant">
            <input v-model="global" type="checkbox" class="h-3.5 w-3.5 rounded border-line text-primary focus:ring-primary/30" />
            All projects
          </label>
        </div>
        <p class="mt-3 text-xs leading-relaxed text-on-surface-variant">
          Downloads every file of the skill, checks it, and asks before replacing anything you changed.
          <NuxtLink to="/docs#cli" class="font-medium text-primary hover:underline">CLI docs</NuxtLink>
        </p>
      </template>

      <!-- skills CLI (skills.sh) -->
      <template v-else-if="tab === 'skills'">
        <RegistryCommandLine :command="skillsCommand" />
        <div class="mt-3 grid grid-cols-[1fr_auto] items-center gap-2">
          <label class="sr-only" for="skills-agent">Agent</label>
          <select id="skills-agent" v-model="skillsAgent" class="input !py-1.5 !text-xs">
            <option v-for="a in AGENTS" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
          <label class="inline-flex cursor-pointer select-none items-center gap-1.5 text-xs text-on-surface-variant">
            <input v-model="skillsGlobal" type="checkbox" class="h-3.5 w-3.5 rounded border-line text-primary focus:ring-primary/30" />
            All projects
          </label>
        </div>
        <p class="mt-3 text-xs leading-relaxed text-on-surface-variant">
          The open <code class="font-mono">skills</code> CLI from skills.sh reads the same GitHub repository. Keep
          <code class="font-mono">-a</code>: without it, it reuses the agents you picked last time, and Claude Code only reads
          <code class="font-mono">.claude/skills</code>.
        </p>
      </template>

      <!-- Manual -->
      <template v-else>
        <div class="grid grid-cols-[1fr_auto] items-center gap-2">
          <label class="sr-only" for="manual-agent">Agent</label>
          <select id="manual-agent" v-model="manualAgent" class="input !py-1.5 !text-xs">
            <option v-for="a in AGENTS" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
          <label class="inline-flex cursor-pointer select-none items-center gap-1.5 text-xs text-on-surface-variant">
            <input v-model="manualGlobal" type="checkbox" class="h-3.5 w-3.5 rounded border-line text-primary focus:ring-primary/30" />
            All projects
          </label>
        </div>
        <div class="mt-3">
          <RegistryCommandLine :command="curlCommand" />
        </div>
        <p class="mt-3 text-xs leading-relaxed text-on-surface-variant">
          Saves SKILL.md to <code class="font-mono text-on-surface">{{ manualPath }}</code> (macOS, Linux, Git Bash).
          <template v-if="extraFiles">
            This skill has {{ extraFiles }} more file{{ extraFiles === 1 ? '' : 's' }}:
            <a v-if="skill.repoUrl" :href="skill.repoUrl" target="_blank" rel="noopener" class="font-medium text-primary hover:underline">get the folder on GitHub</a>
            <template v-else>use the CLI to get them</template>.
          </template>
        </p>
      </template>
    </div>

    <div class="mt-5 grid grid-cols-2 gap-2">
      <button type="button" class="btn-secondary !px-3" @click="copyFile">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ copied === 'file' ? 'check' : 'content_copy' }}</span>
        {{ copied === 'file' ? 'Copied' : 'Copy SKILL.md' }}
      </button>
      <a :href="downloadHref" download="SKILL.md" class="btn-secondary !px-3">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
        Download
      </a>
    </div>
    <a v-if="skill.repoUrl" :href="skill.repoUrl" target="_blank" rel="noopener" class="btn-secondary mt-2 w-full">
      <svg viewBox="0 0 16 16" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
      View on GitHub
    </a>

    <dl class="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
      <div>
        <dt class="text-[11px] uppercase tracking-wider text-on-surface-variant">Installs</dt>
        <dd class="mt-0.5 font-semibold tabular-nums text-on-surface">{{ skill.installs === null ? '–' : compact(skill.installs) }}</dd>
      </div>
      <div>
        <dt class="text-[11px] uppercase tracking-wider text-on-surface-variant">This week</dt>
        <dd class="mt-0.5 font-semibold tabular-nums text-on-surface">{{ skill.installsWeek === null ? '–' : compact(skill.installsWeek) }}</dd>
      </div>
      <div>
        <dt class="text-[11px] uppercase tracking-wider text-on-surface-variant">License</dt>
        <dd class="mt-0.5 truncate font-semibold text-on-surface" :title="skill.license ?? undefined">{{ skill.license ?? '–' }}</dd>
      </div>
    </dl>
    <p class="sr-only" aria-live="polite">{{ copied === 'file' ? 'SKILL.md copied to the clipboard' : '' }}</p>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { AGENTS, agentDirLabel } from '#shared/agents'
import { DEFAULT_INSTALL_AGENT, DEFAULT_SKILLS_REPO, installCommands, skillsCliCommand } from '#shared/registry'
import type { SkillDetail } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useClipboard } from '~/composables/useClipboard'

/**
 * "Install" box of a skill page: the panha-skills command (with agent and scope options),
 * the skills.sh command (always with -a <agent>), or a manual curl per agent; plus
 * Copy / Download, GitHub and stats.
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

const move = (step: number) => {
  const ids = tabs.value.map(t => t.id)
  tab.value = ids[(ids.indexOf(tab.value) + step + ids.length) % ids.length]!
  document.getElementById(`install-tab-${tab.value}`)?.focus()
}

const origin = ref('')
onMounted(() => { origin.value = window.location.origin })

const downloadHref = computed(() => downloadUrl(props.skill.slug))
const commands = computed(() => installCommands({
  slug: props.skill.slug,
  repo: props.skill.repo ?? DEFAULT_SKILLS_REPO,
  installable: props.skill.installable,
  downloadUrl: `${origin.value}${downloadHref.value}`,
}))

const agent = ref('')
const global = ref(false)
const panhaCommand = computed(() =>
  [commands.value.panha, agent.value && `--agent ${agent.value}`, global.value && '--global'].filter(Boolean).join(' '))

const skillsAgent = ref(DEFAULT_INSTALL_AGENT)
const skillsGlobal = ref(false)
const skillsCommand = computed(() =>
  skillsCliCommand(props.skill.repo ?? DEFAULT_SKILLS_REPO, props.skill.slug, { agent: skillsAgent.value, global: skillsGlobal.value }))

const manualAgent = ref(DEFAULT_INSTALL_AGENT)
const manualGlobal = ref(false)
const manualPath = computed(() => {
  const a = AGENTS.find(x => x.id === manualAgent.value) ?? AGENTS[0]!
  return `${agentDirLabel(a, manualGlobal.value ? 'global' : 'project')}/${props.skill.slug}/SKILL.md`
})
const curlCommand = computed(() => `curl --create-dirs -fsSL ${origin.value}${downloadHref.value} -o ${manualPath.value}`)
const extraFiles = computed(() => Math.max(0, props.skill.files.length - 1))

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
