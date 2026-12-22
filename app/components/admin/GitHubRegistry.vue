<template>
  <section class="card p-5 sm:p-6" aria-labelledby="gh-registry-title">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h3 id="gh-registry-title" class="flex items-center gap-2 font-semibold text-on-surface">
          <svg viewBox="0 0 16 16" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
          GitHub registry
        </h3>
        <p v-if="gh" class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-on-surface-variant">
          <a :href="`https://github.com/${gh.repo}`" target="_blank" rel="noopener" class="font-mono text-on-surface hover:text-primary">{{ gh.repo }}</a>
          <span>@{{ gh.branch }}</span>
          <template v-if="gh.commit">
            <span>·</span>
            <a :href="`https://github.com/${gh.repo}/commit/${gh.commit}`" target="_blank" rel="noopener" class="font-mono hover:text-primary">{{ gh.commit.slice(0, 7) }}</a>
          </template>
          <template v-if="gh.fetchedAt"><span>·</span><span :title="new Date(gh.fetchedAt).toLocaleString()">read {{ timeAgo(gh.fetchedAt) }}</span></template>
        </p>
        <p v-else-if="status" class="mt-1 text-xs text-on-surface-variant">Off: set <code class="font-mono">NUXT_PUBLIC_SKILLS_REPO</code> to read skills from GitHub.</p>
      </div>
      <button v-if="gh" class="btn-secondary !px-3 !py-2" :disabled="loading" @click="refresh">
        <span class="material-symbols-outlined text-[18px]" :class="{ 'animate-spin': loading }">sync</span>Refresh
      </button>
    </div>

    <p v-if="error" class="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/5 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300" role="alert">{{ error }}</p>
    <p v-if="message" class="mt-4 rounded-lg border px-4 py-2.5 text-sm" :class="message.ok ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300' : 'border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300'" role="status">
      {{ message.text }}
      <a v-if="message.url" :href="message.url" target="_blank" rel="noopener" class="ml-1 font-medium underline">View commit</a>
    </p>

    <div v-if="!status && loading" class="mt-4 h-24 animate-pulse rounded-xl bg-surface" aria-hidden="true"></div>

    <template v-if="status">
      <!-- Configuration -->
      <ul v-if="gh" class="mt-4 flex flex-wrap gap-2 text-xs">
        <li class="chip" :class="gh.tokenConfigured ? '!text-emerald-700 dark:!text-emerald-300' : ''">
          <span class="material-symbols-outlined text-[14px]">{{ gh.tokenConfigured ? 'key' : 'key_off' }}</span>
          {{ gh.tokenConfigured ? 'Token set: publishing on' : 'No token: read-only (set NUXT_GITHUB_TOKEN)' }}
        </li>
        <li class="chip" :class="gh.webhookConfigured ? '!text-emerald-700 dark:!text-emerald-300' : ''">
          <span class="material-symbols-outlined text-[14px]">webhook</span>
          {{ gh.webhookConfigured ? 'Webhook: instant updates' : 'No webhook: checks every few minutes' }}
        </li>
        <li v-if="gh.rateLimit.remaining !== null" class="chip">
          <span class="material-symbols-outlined text-[14px]">speed</span>
          API {{ gh.rateLimit.remaining }}/{{ gh.rateLimit.limit }} left
        </li>
        <li v-if="!status.databaseReady" class="chip !text-amber-700 dark:!text-amber-300" title="Run section 11 of supabase_schema.sql">
          <span class="material-symbols-outlined text-[14px]">database</span>
          Curation and stats need section 11 of supabase_schema.sql
        </li>
      </ul>
      <p v-if="gh?.error" class="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-200">
        Last GitHub read failed: {{ gh.error }}. The site keeps serving the last good copy.
      </p>

      <!-- Problems in the repository -->
      <details v-if="gh && (gh.issues.length || gh.unindexed.length)" class="mt-4 rounded-xl border border-line" :open="errorCount > 0">
        <summary class="cursor-pointer select-none px-4 py-2.5 text-sm font-medium text-on-surface">
          <span v-if="errorCount" class="text-rose-600 dark:text-rose-400">{{ errorCount }} {{ errorCount === 1 ? 'error' : 'errors' }}</span>
          <span v-if="errorCount && warningCount"> · </span>
          <span v-if="warningCount" class="text-amber-700 dark:text-amber-300">{{ warningCount }} {{ warningCount === 1 ? 'warning' : 'warnings' }}</span>
          <span v-if="gh.unindexed.length"> · {{ gh.unindexed.length }} not in the index yet</span>
        </summary>
        <ul class="max-h-64 divide-y divide-line overflow-y-auto border-t border-line text-sm">
          <li v-for="(issue, i) in gh.issues" :key="i" class="flex gap-3 px-4 py-2">
            <span class="material-symbols-outlined text-[18px]" :class="issue.level === 'error' ? 'text-rose-500' : 'text-amber-500'">{{ issue.level === 'error' ? 'error' : 'warning' }}</span>
            <span class="min-w-0"><code class="font-mono text-xs text-on-surface">{{ issue.path }}</code><span class="block text-on-surface-variant">{{ issue.message }}</span></span>
          </li>
          <li v-if="gh.unindexed.length" class="px-4 py-2 text-on-surface-variant">
            Not in <code class="font-mono">registry/skills.json</code> yet (the site shows them; CI adds them to the index): {{ gh.unindexed.join(', ') }}
          </li>
        </ul>
      </details>

      <!-- Skills -->
      <div class="mt-5 overflow-x-auto rounded-xl border border-line">
        <table class="w-full min-w-[40rem] text-left text-sm">
          <thead class="bg-surface text-xs text-on-surface-variant">
            <tr>
              <th scope="col" class="px-4 py-2.5 font-medium">Skill</th>
              <th scope="col" class="px-3 py-2.5 font-medium">Source</th>
              <th scope="col" class="px-3 py-2.5 text-right font-medium">Installs</th>
              <th scope="col" class="px-3 py-2.5 font-medium">Featured</th>
              <th scope="col" class="px-3 py-2.5 font-medium">Listed</th>
              <th scope="col" class="px-3 py-2.5"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr v-for="s in status.skills" :key="s.slug">
              <td class="px-4 py-2.5">
                <p class="font-medium text-on-surface">{{ s.title }}</p>
                <p class="font-mono text-xs text-on-surface-variant">{{ s.slug }} · v{{ s.version }} · {{ s.files }} {{ s.files === 1 ? 'file' : 'files' }}</p>
              </td>
              <td class="px-3 py-2.5">
                <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide" :class="SOURCE_STYLE[s.source]">{{ s.source }}</span>
              </td>
              <td class="px-3 py-2.5 text-right tabular-nums text-on-surface-variant">{{ s.installs ?? '–' }}</td>
              <td class="px-3 py-2.5">
                <label class="sr-only" :for="`feat-${s.slug}`">Featured: {{ s.title }}</label>
                <select
                  :id="`feat-${s.slug}`"
                  class="input !w-auto !py-1 !pr-8 !text-xs"
                  :value="s.curation?.featured === undefined || s.curation?.featured === null ? 'auto' : s.curation.featured ? 'yes' : 'no'"
                  :disabled="busy === s.slug || !status.databaseReady"
                  @change="setFeatured(s, ($event.target as HTMLSelectElement).value)"
                >
                  <option value="auto">{{ autoLabel(s) }}</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </td>
              <td class="px-3 py-2.5">
                <button
                  type="button"
                  role="switch"
                  class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50"
                  :class="!s.curation?.hidden ? 'bg-primary' : 'bg-line'"
                  :aria-checked="!s.curation?.hidden"
                  :aria-label="`Listed on the site: ${s.title}`"
                  :disabled="busy === s.slug || !status.databaseReady"
                  @click="setHidden(s, !s.curation?.hidden)"
                >
                  <span class="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform" :class="!s.curation?.hidden ? 'translate-x-[18px]' : 'translate-x-0.5'"></span>
                </button>
              </td>
              <td class="whitespace-nowrap px-3 py-2.5 text-right">
                <button
                  v-if="s.source === 'github' && canEdit"
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface hover:text-on-surface"
                  :aria-label="`Edit ${s.title} and its files in the dashboard`"
                  :title="`Edit ${s.title} and its files in the dashboard`"
                  @click="emit('edit', s)"
                >
                  <span class="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <a v-if="s.repoUrl" :href="s.repoUrl" target="_blank" rel="noopener" class="inline-flex h-8 w-8 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface hover:text-on-surface" :aria-label="`${s.title} on GitHub`">
                  <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                </a>
                <button
                  v-if="s.source === 'github' && gh?.tokenConfigured"
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-md text-on-surface-variant hover:bg-rose-500/10 hover:text-rose-600"
                  :aria-label="`Remove ${s.title} from GitHub`"
                  :disabled="busy === s.slug"
                  @click="removeFromGitHub(s)"
                >
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mt-3 text-xs text-on-surface-variant">
        Featured and Listed apply to the website only. To change a GitHub skill's text or its reference files,
        use <span class="material-symbols-outlined align-middle text-[14px]">edit</span> to copy it into the dashboard, then "Publish to GitHub" from its menu below.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { RegistryStatus, RegistryStatusSkill, SkillSource } from '#shared/skills'
import { useSkillAdmin } from '~/composables/useSkillAdmin'

/**
 * /admin → Skills: the GitHub repository the registry reads (commit, configuration, problems
 * found in it), and the website's curation of each skill (featured, listed).
 */
defineProps<{
  /** The dashboard's skills tables are ready, so a GitHub skill can be copied there to edit. */
  canEdit?: boolean
}>()
const emit = defineEmits<{ changed: []; edit: [skill: RegistryStatusSkill] }>()
const api = useSkillAdmin()

const status = ref<RegistryStatus | null>(null)
const loading = ref(false)
const error = ref('')
const busy = ref<string | null>(null)
const message = ref<{ ok: boolean; text: string; url?: string } | null>(null)

const gh = computed(() => status.value?.github ?? null)
const errorCount = computed(() => gh.value?.issues.filter(i => i.level === 'error').length ?? 0)
const warningCount = computed(() => gh.value?.issues.filter(i => i.level === 'warning').length ?? 0)

const SOURCE_STYLE: Record<SkillSource, string> = {
  github: 'bg-on-surface text-background',
  database: 'bg-primary/10 text-primary',
  bundled: 'bg-surface text-on-surface-variant ring-1 ring-line',
}

const say = (ok: boolean, text: string, url?: string) => {
  message.value = { ok, text, url }
  setTimeout(() => { if (message.value?.text === text) message.value = null }, 8000)
}

const load = async () => {
  loading.value = true
  error.value = ''
  try {
    status.value = await api.registryStatus()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not load the registry status.'
  } finally {
    loading.value = false
  }
}

const refresh = async () => {
  loading.value = true
  try {
    const r = await api.refreshRegistry()
    say(!r.error, r.error ? `GitHub: ${r.error}` : `Read ${r.commit ? r.commit.slice(0, 7) : 'the repository'} from GitHub.`)
  } catch (e) {
    say(false, e instanceof Error ? e.message : 'Refresh failed.')
  }
  await load()
  emit('changed')
}

/** "Auto" = the skill's own metadata; its value is only known while no override is set. */
const autoLabel = (s: RegistryStatusSkill) =>
  s.curation?.featured === null || s.curation?.featured === undefined ? `Auto (${s.featured ? 'yes' : 'no'})` : 'Auto (metadata)'

const saveCuration = async (s: RegistryStatusSkill, curation: { featured: boolean | null; hidden: boolean }) => {
  busy.value = s.slug
  try {
    await api.setCuration(s.slug, curation)
    await load()
  } catch (e) {
    say(false, e instanceof Error ? e.message : 'Could not save.')
  } finally {
    busy.value = null
  }
}

const setFeatured = (s: RegistryStatusSkill, value: string) =>
  saveCuration(s, { featured: value === 'auto' ? null : value === 'yes', hidden: !!s.curation?.hidden })

const setHidden = (s: RegistryStatusSkill, hidden: boolean) =>
  saveCuration(s, { featured: s.curation?.featured ?? null, hidden })

const removeFromGitHub = async (s: RegistryStatusSkill) => {
  if (!confirm(`Delete skills/${s.slug} from ${gh.value?.repo}? This commits to the repository. People who installed it keep their copy.`)) return
  busy.value = s.slug
  try {
    const r = await api.removeFromGitHub(s.slug)
    say(true, `Removed ${s.slug} from GitHub.`, r.url)
    await load()
    emit('changed')
  } catch (e) {
    say(false, e instanceof Error ? e.message : 'Could not remove it.')
  } finally {
    busy.value = null
  }
}

const timeAgo = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`
  return new Date(iso).toLocaleDateString()
}

onMounted(load)
defineExpose({ load, say })
</script>
