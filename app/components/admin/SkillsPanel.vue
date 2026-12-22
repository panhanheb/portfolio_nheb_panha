<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold text-on-surface">Agent skills</h2>
        <p class="text-sm text-on-surface-variant">
          SKILL.md files on your skills site<template v-if="siteHost"> (<a :href="siteUrl" target="_blank" rel="noopener" class="underline decoration-line underline-offset-2 hover:text-on-surface">{{ siteHost }}</a>)</template>. Drafts stay here until you publish them.
        </p>
      </div>
      <div v-if="!missing" class="flex gap-2">
        <button class="btn-secondary" :disabled="loading" @click="showCategories = true">
          <span class="material-symbols-outlined text-[18px]">category</span>Categories
        </button>
        <button class="btn-primary" :disabled="loading" @click="openEditor(null)">
          <span class="material-symbols-outlined text-[18px]">add</span>New skill
        </button>
      </div>
    </div>

    <p v-if="notice" class="mt-4 rounded-lg border px-4 py-2.5 text-sm" :class="noticeClass" role="status">{{ notice.text }}</p>

    <!-- The GitHub repository (the CLI's source) and the site's curation -->
    <AdminGitHubRegistry ref="githubPanel" class="mt-6" :can-edit="!missing && !!data" @edit="editFromGitHub" />

    <h3 class="mt-10 font-semibold text-on-surface">Written in the dashboard</h3>
    <p class="mt-0.5 text-sm text-on-surface-variant">Skills stored in Supabase. Use "Publish to GitHub" to make one installable with the CLI.</p>

    <div v-if="loading && !data" class="mt-6 text-sm text-on-surface-variant">Loading…</div>

    <!-- The registry tables aren't in Supabase yet -->
    <div v-else-if="missing" class="card mt-6 p-6 sm:p-8">
      <div class="flex items-start gap-4">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <span class="material-symbols-outlined">database</span>
        </span>
        <div class="min-w-0">
          <h3 class="font-semibold text-on-surface">Set up the skills registry</h3>
          <p class="mt-1 text-sm text-on-surface-variant">
            The skills tables aren't in your Supabase project yet. Until they are, the skills site shows the
            <code class="font-mono">agent/*.md</code> files from the repository.
          </p>
          <ol class="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-on-surface">
            <li>Open your Supabase project → <strong>SQL Editor</strong>.</li>
            <li>Run section <strong>10. Skills registry</strong> of <code class="font-mono">supabase_schema.sql</code> (running the whole file is safe too).</li>
            <li>Come back and click <strong>Check again</strong>, then import the bundled skills.</li>
          </ol>
          <button class="btn-primary mt-5" :disabled="loading" @click="load">
            <span class="material-symbols-outlined text-[18px]" :class="{ 'animate-spin': loading }">refresh</span>Check again
          </button>
        </div>
      </div>
    </div>

    <div v-else-if="loadError" class="card mt-6 px-6 py-10 text-center">
      <p class="text-sm text-rose-600 dark:text-rose-400">{{ loadError }}</p>
      <button class="btn-secondary mt-4" @click="load">Try again</button>
    </div>

    <template v-else-if="data">
      <!-- Bundled agent/*.md files not in the registry yet -->
      <div v-if="pendingImports.length" class="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <span class="material-symbols-outlined">move_to_inbox</span>
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium text-on-surface">
            {{ pendingImports.length === 1 ? '1 skill file' : `${pendingImports.length} skill files` }} in <code class="font-mono">agent/</code> {{ pendingImports.length === 1 ? "isn't" : "aren't" }} in the registry yet
          </p>
          <p class="mt-0.5 truncate text-xs text-on-surface-variant" :title="pendingImports.map(b => b.title).join(', ')">
            {{ pendingImports.map(b => b.title).join(', ') }}
          </p>
        </div>
        <button class="btn-primary" :disabled="importing" @click="importAll">
          <Icon v-if="importing" name="mdi:loading" class="animate-spin" />
          <span v-else class="material-symbols-outlined text-[18px]">download</span>
          {{ importing ? 'Importing…' : 'Import' }}
        </button>
      </div>

      <!-- Summary -->
      <div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="s in summary" :key="s.label" class="card p-4">
          <p class="text-xs font-medium text-on-surface-variant">{{ s.label }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{{ s.value }}</p>
        </div>
      </div>

      <!-- Filters -->
      <div class="mt-6 flex flex-wrap items-center gap-3">
        <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
          <button
            v-for="f in filters"
            :key="f.key"
            role="tab"
            class="filter-btn"
            :class="filter === f.key ? 'filter-btn-active' : 'filter-btn-idle'"
            :aria-selected="filter === f.key"
            @click="filter = f.key"
          >
            {{ f.label }} <span class="ml-1 tabular-nums opacity-70">{{ countFor(f.key) }}</span>
          </button>
        </div>
        <label class="relative ml-auto w-full sm:w-64">
          <span class="sr-only">Search skills</span>
          <span class="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">search</span>
          <input v-model="query" type="search" class="input !py-2 !pl-9" placeholder="Search title, slug, tag…" />
        </label>
      </div>

      <div v-if="!data.skills.length" class="card mt-4 px-6 py-12 text-center text-sm text-on-surface-variant">
        No skills yet. Import the bundled ones above, or click "New skill".
      </div>
      <div v-else-if="!visible.length" class="card mt-4 px-6 py-12 text-center text-sm text-on-surface-variant">
        No skills match.
      </div>

      <ul v-else class="mt-4 grid gap-3">
        <li v-for="s in visible" :key="s.id" class="card flex flex-wrap items-center gap-4 p-4" :class="{ 'opacity-70': s.status === 'archived' }">
          <div class="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface">
            <img v-if="s.coverImage" :src="s.coverImage" alt="" class="h-full w-full object-cover" />
            <span v-else class="material-symbols-outlined text-[22px] text-on-surface-variant">auto_awesome</span>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <button class="truncate text-left font-semibold text-on-surface hover:text-primary" @click="openEditor(s)">{{ s.title }}</button>
              <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" :class="statusStyle[s.status]">{{ statusLabel[s.status] }}</span>
              <span v-if="!s.isPublic" class="chip !py-0.5" title="Opens by link only: not in lists, search or the sitemap">
                <span class="material-symbols-outlined text-[14px]">link</span>Unlisted
              </span>
              <span v-if="s.featured" class="chip !py-0.5">
                <span class="material-symbols-outlined text-[14px]">star</span>Featured
              </span>
            </div>
            <p class="mt-1 flex flex-wrap gap-x-2 text-xs text-on-surface-variant">
              <span class="font-mono">v{{ s.version }}</span>
              <span>·</span><span>{{ categoryName(s.categoryId) }}</span>
              <span>·</span><span class="font-mono">/{{ s.slug }}</span>
              <span>·</span><span>{{ s.downloads === 1 ? '1 download' : `${s.downloads} downloads` }}</span>
              <span>·</span><span :title="new Date(s.updatedAt).toLocaleString()">updated {{ timeAgo(s.updatedAt) }}</span>
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="btn-secondary !px-3 !py-2" @click="openEditor(s)">
              <span class="material-symbols-outlined text-[18px]">edit</span>Edit
            </button>
            <button
              v-if="s.status === 'published'"
              class="btn-secondary !px-3 !py-2"
              :disabled="busyId === s.id"
              title="Back to draft: hidden from the skills site"
              @click="changeStatus(s, 'unpublish')"
            >
              <span class="material-symbols-outlined text-[18px]">unpublished</span>Unpublish
            </button>
            <button v-else class="btn-secondary !px-3 !py-2" :disabled="busyId === s.id" @click="changeStatus(s, 'publish')">
              <span class="material-symbols-outlined text-[18px]">publish</span>{{ s.status === 'archived' ? 'Restore' : 'Publish' }}
            </button>

            <div class="relative">
              <button
                class="btn-secondary !px-2.5 !py-2"
                :aria-expanded="menuFor === s.id"
                :aria-label="`More actions for ${s.title}`"
                @click.stop="menuFor = menuFor === s.id ? null : s.id"
              >
                <span class="material-symbols-outlined text-[18px]">more_horiz</span>
              </button>
              <div
                v-if="menuFor === s.id"
                class="absolute right-0 top-full z-20 mt-1 w-48 overflow-hidden rounded-xl border border-line bg-background py-1 shadow-lg"
                role="menu"
                @click.stop
              >
                <a v-if="s.status === 'published'" :href="skillsUrl(`/${s.slug}`)" target="_blank" rel="noopener" class="menu-item" role="menuitem" @click="menuFor = null">
                  <span class="material-symbols-outlined text-[18px]">open_in_new</span>View on site
                </a>
                <button class="menu-item" role="menuitem" @click="openHistory(s)">
                  <span class="material-symbols-outlined text-[18px]">history</span>History
                </button>
                <button v-if="s.status !== 'archived'" class="menu-item" role="menuitem" :disabled="busyId === s.id" @click="publishToGitHub(s)">
                  <span class="material-symbols-outlined text-[18px]">upload</span>Publish to GitHub
                </button>
                <button v-if="s.status !== 'archived'" class="menu-item" role="menuitem" @click="changeStatus(s, 'archive')">
                  <span class="material-symbols-outlined text-[18px]">inventory_2</span>Archive
                </button>
                <button class="menu-item !text-rose-600 dark:!text-rose-400" role="menuitem" @click="removeSkill(s)">
                  <span class="material-symbols-outlined text-[18px]">delete</span>Delete
                </button>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </template>

    <AdminSkillEditor
      v-if="editor"
      :key="editor.key"
      :skill="editor.skill"
      :restore="editor.restore"
      :notice="editor.notice"
      :categories="data?.categories ?? []"
      :tags="data?.tags ?? []"
      @close="editor = null"
      @saved="onSaved"
      @categories-changed="load"
    />
    <AdminSkillVersions :skill="historyFor" @close="historyFor = null" @restore="restoreVersion" />
    <AdminSkillCategories :open="showCategories" :categories="data?.categories ?? []" @close="showCategories = false" @changed="load" />
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { AdminSkill, AdminSkillVersion, GitHubPublishPlan, RegistryStatusSkill, SkillStatus, SkillsManageResponse } from '#shared/skills'
import type { SkillFile } from '#shared/skillFiles'
import { SkillApiError, useSkillAdmin } from '~/composables/useSkillAdmin'
import { useAgentSkills } from '~/composables/useAgentSkills'

const emit = defineEmits<{ changed: [] }>()
const api = useSkillAdmin()
const { skillsUrl } = useAgentSkills()

const statusLabel: Record<SkillStatus, string> = { draft: 'Draft', published: 'Published', archived: 'Archived' }
const statusStyle: Record<SkillStatus, string> = {
  draft: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  published: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  archived: 'bg-zinc-500/10 text-on-surface-variant',
}

const data = ref<SkillsManageResponse | null>(null)
const loading = ref(true)
const loadError = ref('')
const missing = ref(false)
const importing = ref(false)
const busyId = ref<string | null>(null)
const menuFor = ref<string | null>(null)
const notice = ref<{ ok: boolean; text: string } | null>(null)

type Filter = 'all' | SkillStatus
const filter = ref<Filter>('all')
const query = ref('')
const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'published', label: 'Published' },
  { key: 'draft', label: 'Drafts' },
  { key: 'archived', label: 'Archived' },
]

type EditorRestore = { version: string; content: string; files?: SkillFile[] }
const editor = ref<{ key: number; skill: AdminSkill | null; restore: EditorRestore | null; notice: string } | null>(null)
const historyFor = ref<AdminSkill | null>(null)
const showCategories = ref(false)

const siteUrl = ref('')
const siteHost = computed(() => siteUrl.value.replace(/^https?:\/\//, '').replace(/\/$/, ''))

const noticeClass = computed(() => notice.value?.ok
  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300')

const flash = (ok: boolean, text: string) => {
  notice.value = { ok, text }
  setTimeout(() => { if (notice.value?.text === text) notice.value = null }, 5000)
}

/* --------------------------------- GitHub --------------------------------- */

const githubPanel = ref<{ load: () => Promise<void>; say: (ok: boolean, text: string, url?: string) => void } | null>(null)

/** One line per kind of change, for the confirmation ("New: a, b"). */
const describePlan = (plan: GitHubPublishPlan) => {
  const list = (paths: string[]) => (paths.length > 6 ? `${paths.slice(0, 6).join(', ')} and ${paths.length - 6} more` : paths.join(', '))
  return [
    plan.added.length && `New: ${list(plan.added)}`,
    plan.changed.length && `Changed: ${list(plan.changed)}`,
    plan.deleted.length && `Deleted (no longer in the skill): ${list(plan.deleted)}`,
    plan.unchanged.length && `Unchanged: ${plan.unchanged.length} ${plan.unchanged.length === 1 ? 'file' : 'files'}`,
    plan.kept.length && `Kept as they are (images, PDFs): ${list(plan.kept)}`,
  ].filter(Boolean).join('\n')
}

/**
 * Commit the skill (SKILL.md, its files, a CHANGELOG entry) to the repository the CLI installs
 * from. Shows what would change first; commits only after the admin agrees.
 */
const publishToGitHub = async (s: AdminSkill) => {
  menuFor.value = null
  busyId.value = s.id
  try {
    const { plan } = await api.publishToGitHub(s.id, true)
    if (!plan.added.length && !plan.changed.length && !plan.deleted.length) {
      githubPanel.value?.say(true, `"${s.title}" v${s.version} is already up to date on GitHub.`)
      return
    }
    if (!confirm(`Publish "${s.title}" v${s.version} to skills/${s.slug} on GitHub?\n\n${describePlan(plan)}\n\nThis makes one commit.`)) return
    const r = await api.publishToGitHub(s.id)
    githubPanel.value?.say(true, r.commit
      ? `Published "${s.title}" v${s.version} to GitHub. CI adds it to the index; it is installable now.`
      : `"${s.title}" v${s.version} is already up to date on GitHub.`, r.url ?? undefined)
    await githubPanel.value?.load()
    emit('changed')
  } catch (e: any) {
    const issue = e instanceof SkillApiError && e.issues.length ? `: ${e.issues[0]!.message}` : ''
    flash(false, `${e.message}${issue && !e.message.includes(issue.slice(2)) ? issue : ''}`)
  } finally {
    busyId.value = null
  }
}

/**
 * Edit a GitHub skill: open its dashboard copy, or copy it (with its reference files) from the
 * repository first. A dashboard copy with another version is only replaced after asking.
 */
const editFromGitHub = async (s: RegistryStatusSkill) => {
  const copy = data.value?.skills.find(x => x.slug === s.slug)
  if (copy && copy.version === s.version) {
    openEditor(copy)
    return
  }
  if (copy && !confirm(
    `The dashboard copy of ${s.slug} is v${copy.version}; GitHub has v${s.version}.\n\n` +
    `OK: replace the dashboard copy with the GitHub files (History keeps v${copy.version}).\nCancel: open the dashboard copy as it is.`,
  )) {
    openEditor(copy)
    return
  }
  try {
    const r = await api.importFromGitHub(s.slug, !!copy)
    await load()
    const kept = r.skipped.length ? ` ${r.skipped.length} image/PDF ${r.skipped.length === 1 ? 'file stays' : 'files stay'} in the repository.` : ''
    openEditor(data.value?.skills.find(x => x.id === r.skill.id) ?? r.skill, null,
      `Copied from GitHub with ${r.files} ${r.files === 1 ? 'file' : 'files'} (see Files).${kept} The site keeps the GitHub version until you use "Publish to GitHub".`)
  } catch (e: any) {
    flash(false, e.message)
  }
}

/* --------------------------------- Lists --------------------------------- */

const pendingImports = computed(() => data.value?.bundled.filter(b => !b.imported) ?? [])

const countFor = (f: Filter) => (data.value?.skills ?? []).filter(s => f === 'all' || s.status === f).length

const summary = computed(() => {
  const skills = data.value?.skills ?? []
  return [
    { label: 'Published', value: skills.filter(s => s.status === 'published').length },
    { label: 'Drafts', value: skills.filter(s => s.status === 'draft').length },
    { label: 'Categories', value: data.value?.categories.length ?? 0 },
    { label: 'Downloads', value: skills.reduce((n, s) => n + s.downloads, 0) },
  ]
})

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return (data.value?.skills ?? [])
    .filter(s => filter.value === 'all' || s.status === filter.value)
    .filter(s => !q || [s.title, s.slug, s.description, categoryName(s.categoryId), ...s.tags].some(v => v.toLowerCase().includes(q)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
})

const categoryName = (id: string | null) => data.value?.categories.find(c => c.id === id)?.name ?? 'No category'

const timeAgo = (iso: string) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  return d < 30 ? `${d}d ago` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const load = async () => {
  loading.value = true
  loadError.value = ''
  try {
    data.value = await api.manage()
    missing.value = false
  } catch (e: any) {
    missing.value = e instanceof SkillApiError && e.code === 'registry_missing'
    if (!missing.value) loadError.value = e.message
  } finally {
    loading.value = false
  }
}

/* -------------------------------- Actions -------------------------------- */

const openEditor = (skill: AdminSkill | null, restore: EditorRestore | null = null, notice = '') => {
  menuFor.value = null
  editor.value = { key: Date.now(), skill, restore, notice }
}

const openHistory = (s: AdminSkill) => {
  menuFor.value = null
  historyFor.value = s
}

const restoreVersion = (v: AdminSkillVersion) => {
  const skill = historyFor.value
  historyFor.value = null
  if (skill) openEditor(skill, { version: v.version, content: v.content, files: v.files })
}

/** Keep the list current while the editor stays open. */
const onSaved = (saved: AdminSkill) => {
  if (data.value) {
    const i = data.value.skills.findIndex(s => s.id === saved.id)
    if (i >= 0) data.value.skills[i] = { ...saved, downloads: data.value.skills[i]!.downloads }
    else data.value.skills.unshift(saved)
  }
  emit('changed')
  load()
}

const changeStatus = async (s: AdminSkill, action: 'publish' | 'unpublish' | 'archive') => {
  menuFor.value = null
  if (action === 'archive' && !confirm(`Archive "${s.title}"? It leaves the skills site; you can restore it later.`)) return
  busyId.value = s.id
  try {
    await api[action](s.id)
    flash(true, { publish: `Published "${s.title}".`, unpublish: `"${s.title}" is a draft again.`, archive: `Archived "${s.title}".` }[action])
    await load()
    emit('changed')
  } catch (e: any) {
    // The server says what is missing before a skill can go live: open the editor to fix it.
    if (e instanceof SkillApiError && e.code === 'invalid') {
      flash(false, `"${s.title}" isn't ready to publish: ${e.issues[0]?.message ?? e.message}`)
      openEditor(s)
    } else flash(false, e.message)
  } finally {
    busyId.value = null
  }
}

const removeSkill = async (s: AdminSkill) => {
  menuFor.value = null
  if (!confirm(`Delete "${s.title}" and its version history? This cannot be undone.${s.status === 'published' ? ' Its page and download link stop working.' : ''}`)) return
  busyId.value = s.id
  try {
    await api.remove(s.id)
    flash(true, `Deleted "${s.title}".`)
    await load()
    emit('changed')
  } catch (e: any) {
    flash(false, e.message)
  } finally {
    busyId.value = null
  }
}

const importAll = async () => {
  importing.value = true
  try {
    const { imported, skipped } = await api.importBundled(pendingImports.value.map(b => b.slug))
    const drafts = imported.filter(i => i.status !== 'published').length
    const lines = [`Imported ${imported.length === 1 ? '1 skill' : `${imported.length} skills`}.`]
    if (drafts) lines.push(`${drafts === 1 ? 'One needs' : `${drafts} need`} fixes before publishing, so ${drafts === 1 ? 'it is a draft' : 'they are drafts'}.`)
    for (const x of skipped) lines.push(`Skipped ${x.slug}: ${x.reason}`)
    flash(imported.length > 0 || !skipped.length, lines.join(' '))
    await load()
    emit('changed')
  } catch (e: any) {
    flash(false, e.message)
  } finally {
    importing.value = false
  }
}

const closeMenu = () => (menuFor.value = null)

onMounted(() => {
  siteUrl.value = skillsUrl('/')
  window.addEventListener('click', closeMenu)
  load()
})
onBeforeUnmount(() => window.removeEventListener('click', closeMenu))
</script>

<style scoped>
.menu-item {
  @apply flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-on-surface transition-colors hover:bg-surface;
}
</style>
