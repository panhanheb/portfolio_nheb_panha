<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold text-on-surface">Docs</h2>
        <p class="text-sm text-on-surface-variant">
          Topics and pages of your docs site,
          <a :href="docsHome" target="_blank" rel="noopener" class="font-medium text-primary hover:underline">{{ docsHost }}</a>.
        </p>
      </div>
      <div v-if="!missingTables" class="flex flex-wrap gap-2">
        <button class="btn-secondary" :disabled="importing || loading" @click="importDialog = true">
          <span class="material-symbols-outlined text-[18px]">download</span>Import bundled docs
        </button>
        <button class="btn-primary" :disabled="loading" @click="openTopic()">
          <span class="material-symbols-outlined text-[18px]">add</span>New topic
        </button>
      </div>
    </div>

    <p v-if="notice" class="mt-4 rounded-lg border px-4 py-2.5 text-sm" :class="noticeClass" role="status">{{ notice.text }}</p>

    <!-- What the site shows right now -->
    <div v-if="liveSource" class="card mt-6 flex flex-wrap items-center gap-3 px-5 py-4 text-sm">
      <span class="flex h-9 w-9 items-center justify-center rounded-lg" :class="liveSource === 'database' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-sky-500/10 text-sky-600 dark:text-sky-400'">
        <span class="material-symbols-outlined text-[20px]">{{ liveSource === 'database' ? 'database' : 'folder_open' }}</span>
      </span>
      <p class="min-w-0 flex-1 text-on-surface-variant">
        <template v-if="liveSource === 'database'">
          The docs site shows the <strong class="text-on-surface">published topics and pages below</strong>. Changes appear within 30 seconds.
        </template>
        <template v-else>
          The docs site shows the <strong class="text-on-surface">bundled files in content/docs</strong>
          ({{ bundledPages }} pages). It switches to the database as soon as a page here is published in a published topic.
        </template>
      </p>
    </div>

    <div v-if="loading" class="mt-6 text-sm text-on-surface-variant">Loading…</div>

    <!-- Tables not created yet -->
    <div v-else-if="missingTables" class="card mt-6 px-5 py-7 sm:px-6 sm:py-8">
      <div class="flex items-start gap-4">
        <span class="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 sm:flex">
          <span class="material-symbols-outlined">database</span>
        </span>
        <div class="min-w-0 flex-1 text-sm text-on-surface-variant">
          <p class="text-base font-semibold text-on-surface">One step before you can add docs here</p>
          <p class="mt-1">
            Your Supabase project doesn't have the docs tables yet. Create them once, and then you can write, import and publish docs from this page.
            Until then the docs site keeps serving the files in <code class="font-mono">content/docs</code>.
          </p>

          <ol class="mt-5 space-y-4">
            <li class="flex gap-3">
              <span class="step-no">1</span>
              <div class="min-w-0 flex-1">
                <p class="font-medium text-on-surface">Copy the setup SQL</p>
                <p class="mt-0.5">It creates <code class="font-mono">doc_topics</code> and <code class="font-mono">doc_pages</code>, readable by everyone when published and writable by admins only. It is section 13 of <code class="font-mono">supabase_schema.sql</code>, safe to run again.</p>
                <div class="mt-2 flex flex-wrap gap-2">
                  <button class="btn-secondary" @click="copySetupSql">
                    <span class="material-symbols-outlined text-[18px]">{{ sqlCopied ? 'check' : 'content_copy' }}</span>{{ sqlCopied ? 'Copied' : 'Copy SQL' }}
                  </button>
                  <button class="btn-secondary" :aria-expanded="showSql" @click="showSql = !showSql">
                    <span class="material-symbols-outlined text-[18px]">{{ showSql ? 'visibility_off' : 'code' }}</span>{{ showSql ? 'Hide SQL' : 'Show SQL' }}
                  </button>
                </div>
                <pre v-if="showSql" class="mt-3 max-h-72 overflow-auto rounded-lg border border-outline-variant/40 bg-surface p-3 font-mono text-[12px] leading-relaxed text-on-surface">{{ docsSetupSql }}</pre>
              </div>
            </li>
            <li class="flex gap-3">
              <span class="step-no">2</span>
              <div class="min-w-0 flex-1">
                <p class="font-medium text-on-surface">Run it in the Supabase SQL Editor</p>
                <p class="mt-0.5">Paste it into a new query and press <strong class="text-on-surface">Run</strong>.</p>
                <a :href="sqlEditorUrl" target="_blank" rel="noopener" class="btn-secondary mt-2 inline-flex">
                  <span class="material-symbols-outlined text-[18px]">open_in_new</span>Open SQL Editor
                </a>
              </div>
            </li>
            <li class="flex gap-3">
              <span class="step-no">3</span>
              <div class="min-w-0 flex-1">
                <p class="font-medium text-on-surface">Come back and check</p>
                <p class="mt-0.5">Then import the bundled docs or add your own.</p>
                <button class="btn-primary mt-2" :disabled="loading" @click="recheck">
                  <span class="material-symbols-outlined text-[18px]">refresh</span>Check again
                </button>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </div>

    <div v-else-if="!topics.length" class="card mt-6 px-6 py-12 text-center text-sm text-on-surface-variant">
      <span class="material-symbols-outlined text-3xl opacity-50">menu_book</span>
      <p class="mt-2 text-base font-semibold text-on-surface">No docs in the database yet</p>
      <p class="mt-1">Import the bundled docs{{ bundledPages ? ` (${bundledPages} pages)` : '' }} to edit them here, or start your own topic.</p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <button class="btn-secondary" :disabled="importing" @click="importDialog = true">
          <span class="material-symbols-outlined text-[18px]">download</span>Import bundled docs
        </button>
        <button class="btn-primary" @click="openTopic()">
          <span class="material-symbols-outlined text-[18px]">add</span>New topic
        </button>
      </div>
    </div>

    <!-- Sections -> topics -> pages -->
    <div v-else class="mt-6 space-y-8">
      <div v-for="(section, si) in sections" :key="section.name">
        <div class="flex items-center gap-2">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{{ section.name }}</h3>
          <span class="h-px flex-1 bg-line"></span>
          <button class="icon-btn" :disabled="si === 0 || busy" aria-label="Move section up" @click="moveSection(si, -1)">
            <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
          </button>
          <button class="icon-btn" :disabled="si === sections.length - 1 || busy" aria-label="Move section down" @click="moveSection(si, 1)">
            <span class="material-symbols-outlined text-[18px]">arrow_downward</span>
          </button>
        </div>

        <ul class="mt-3 grid gap-3">
          <li v-for="(t, ti) in section.topics" :key="t.id" class="card overflow-hidden">
            <div class="flex flex-wrap items-center gap-3 p-4">
              <button
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-background"
                :aria-label="open.has(t.id) ? `Hide pages of ${t.title}` : `Show pages of ${t.title}`"
                :aria-expanded="open.has(t.id)"
                @click="toggle(t.id)"
              >
                <DocsIcon :name="t.icon" size-class="text-[24px] text-primary" />
              </button>
              <button class="min-w-0 flex-1 text-left" @click="toggle(t.id)">
                <span class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold text-on-surface">{{ t.title }}</span>
                  <span class="status" :class="statusClass(t.status)">{{ t.status }}</span>
                </span>
                <span class="mt-0.5 block truncate text-xs text-on-surface-variant">
                  /{{ t.slug }} · {{ pagesOf(t.id).length }} {{ pagesOf(t.id).length === 1 ? 'page' : 'pages' }}<template v-if="t.description"> · {{ t.description }}</template>
                </span>
              </button>
              <div class="flex flex-wrap items-center gap-1">
                <button class="icon-btn" :disabled="ti === 0 || busy" aria-label="Move topic up" @click="moveTopic(si, ti, -1)">
                  <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
                </button>
                <button class="icon-btn" :disabled="ti === section.topics.length - 1 || busy" aria-label="Move topic down" @click="moveTopic(si, ti, 1)">
                  <span class="material-symbols-outlined text-[18px]">arrow_downward</span>
                </button>
                <button class="btn-secondary !px-3 !py-2" :disabled="busy" @click="togglePublished('doc_topics', t)">
                  {{ t.status === 'published' ? 'Unpublish' : 'Publish' }}
                </button>
                <button class="btn-secondary !px-3 !py-2" @click="openTopic(t)">
                  <span class="material-symbols-outlined text-[18px]">edit</span>Edit
                </button>
                <button class="btn-secondary !px-3 !py-2 hover:!border-rose-400 hover:!text-rose-600" :aria-label="`Delete ${t.title}`" @click="deleteTopic(t)">
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>

            <!-- Pages -->
            <div v-if="open.has(t.id)" class="border-t border-line bg-surface/40 px-4 py-3">
              <ol v-if="pagesOf(t.id).length" class="divide-y divide-line">
                <li v-for="(p, pi) in pagesOf(t.id)" :key="p.id" class="flex flex-wrap items-center gap-3 py-2.5">
                  <span class="w-6 text-right text-xs tabular-nums text-on-surface-variant">{{ pi + 1 }}</span>
                  <button class="min-w-0 flex-1 text-left" @click="openPage(t, p)">
                    <span class="flex flex-wrap items-center gap-2 text-sm">
                      <span class="font-medium text-on-surface">{{ p.title }}</span>
                      <span v-if="pi === 0" class="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">Overview</span>
                      <span class="status" :class="statusClass(p.status)">{{ p.status }}</span>
                    </span>
                    <span class="block truncate text-xs text-on-surface-variant">/{{ t.slug }}/{{ p.slug }}<template v-if="p.summary"> · {{ p.summary }}</template></span>
                  </button>
                  <div class="flex items-center gap-1">
                    <button class="icon-btn" :disabled="pi === 0 || busy" aria-label="Move page up" @click="movePage(t, pi, -1)">
                      <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
                    </button>
                    <button class="icon-btn" :disabled="pi === pagesOf(t.id).length - 1 || busy" aria-label="Move page down" @click="movePage(t, pi, 1)">
                      <span class="material-symbols-outlined text-[18px]">arrow_downward</span>
                    </button>
                    <a
                      v-if="p.status === 'published' && t.status === 'published'"
                      :href="docsUrl(`/${t.slug}/${p.slug}`)"
                      target="_blank"
                      rel="noopener"
                      class="icon-btn"
                      :aria-label="`View ${p.title}`"
                    >
                      <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                    </a>
                    <button class="icon-btn" :aria-label="`Edit ${p.title}`" @click="openPage(t, p)">
                      <span class="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button class="icon-btn hover:!text-rose-600" :aria-label="`Delete ${p.title}`" @click="deletePage(p)">
                      <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </li>
              </ol>
              <p v-else class="py-2 text-sm text-on-surface-variant">No pages yet. The first page you add is the topic's overview.</p>
              <button class="btn-secondary mt-2 !px-3 !py-2 !text-sm" @click="openPage(t, null)">
                <span class="material-symbols-outlined text-[18px]">note_add</span>Add page
              </button>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <!-- Topic editor -->
    <AdminModal :open="!!topicForm" :title="topicForm?.id ? 'Edit topic' : 'New topic'" @close="topicForm = null">
      <form v-if="topicForm" class="grid gap-4 sm:grid-cols-2" @submit.prevent="submitTopic">
        <label>
          <span class="label">Title *</span>
          <input v-model="topicForm.title" required :maxlength="DOC_LIMITS.title" class="input" placeholder="Flutter" @input="autoTopicSlug" />
        </label>
        <label>
          <span class="label">Slug * <span class="font-normal text-on-surface-variant">(/{{ topicForm.slug || '…' }})</span></span>
          <input v-model.trim="topicForm.slug" required :maxlength="DOC_LIMITS.slug" class="input font-mono" placeholder="flutter" @input="topicSlugTouched = true" />
        </label>
        <label>
          <span class="label">Section * <span class="font-normal text-on-surface-variant">(sidebar group)</span></span>
          <input v-model="topicForm.section" required list="doc-sections" :maxlength="DOC_LIMITS.section" class="input" placeholder="Frameworks" />
          <datalist id="doc-sections">
            <option v-for="s in sectionNames" :key="s" :value="s" />
          </datalist>
        </label>
        <label>
          <span class="label">Icon</span>
          <span class="flex gap-2">
            <input v-model.trim="topicForm.icon" :maxlength="DOC_LIMITS.icon" class="input font-mono" placeholder="logos:flutter or home" />
            <span class="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-line">
              <DocsIcon v-if="topicForm.icon" :name="topicForm.icon" size-class="text-[22px] text-primary" />
            </span>
          </span>
          <span class="mt-1 block text-xs text-on-surface-variant">
            An Iconify name (<a href="https://icones.js.org" target="_blank" rel="noopener" class="text-primary hover:underline">icones.js.org</a>, e.g. devicon:flutter)
            or a Material Symbols name (home, database).
          </span>
        </label>
        <label class="sm:col-span-2">
          <span class="label flex justify-between">
            <span>Description</span>
            <span class="font-normal tabular-nums text-on-surface-variant">{{ topicForm.description.length }}/{{ DOC_LIMITS.description }}</span>
          </span>
          <textarea v-model="topicForm.description" rows="2" :maxlength="DOC_LIMITS.description" class="input" placeholder="Build beautiful, cross-platform applications from a single codebase."></textarea>
        </label>
        <label class="sm:col-span-2">
          <span class="label">Tags <span class="font-normal text-on-surface-variant">(comma separated, up to {{ DOC_LIMITS.tags }})</span></span>
          <input v-model="topicTags" class="input" placeholder="Framework, Mobile, Web, Desktop" />
        </label>
        <fieldset v-if="otherTopics.length" class="sm:col-span-2">
          <legend class="label">Related docs <span class="font-normal text-on-surface-variant">(up to {{ DOC_LIMITS.related }}, shown beside every page)</span></legend>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="o in otherTopics"
              :key="o.id"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors"
              :class="topicForm.related.includes(o.slug) ? 'border-primary bg-primary/10 text-primary' : 'border-line text-on-surface-variant hover:text-on-surface'"
              :aria-pressed="topicForm.related.includes(o.slug)"
              @click="toggleRelated(o.slug)"
            >
              <DocsIcon :name="o.icon" size-class="text-[16px]" />{{ o.title }}
            </button>
          </div>
        </fieldset>
        <div class="sm:col-span-2">
          <span class="label">Cover image <span class="font-normal text-on-surface-variant">(optional: replaces the laptop illustration on the overview)</span></span>
          <AdminImageUpload v-model="topicCover" folder="docs" />
        </div>
        <label>
          <span class="label">Status</span>
          <select v-model="topicForm.status" class="input">
            <option value="draft">Draft (admins only)</option>
            <option value="published">Published</option>
          </select>
        </label>

        <ul v-if="topicIssues.length" class="space-y-1 text-sm text-rose-600 dark:text-rose-400 sm:col-span-2">
          <li v-for="i in topicIssues" :key="i">{{ i }}</li>
        </ul>
        <p v-if="topicError" class="text-sm text-rose-600 dark:text-rose-400 sm:col-span-2">{{ topicError }}</p>

        <div class="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
          <button type="button" class="btn-secondary" @click="topicForm = null">Cancel</button>
          <button type="submit" class="btn-primary" :disabled="savingTopic || topicIssues.length > 0">{{ savingTopic ? 'Saving…' : 'Save topic' }}</button>
        </div>
      </form>
    </AdminModal>

    <!-- Import -->
    <AdminModal :open="importDialog" title="Import bundled docs" @close="importDialog = false">
      <div class="space-y-4 text-sm text-on-surface-variant">
        <p>
          Copies the topics and pages in <code class="font-mono">content/docs</code> ({{ bundledPages || 'the bundled' }} pages) into the database,
          so you can edit them here. Nothing is overwritten: a topic or page that already exists (same slug) is skipped.
        </p>
        <label class="flex items-start gap-3 rounded-lg border border-line p-3">
          <input v-model="importPublished" type="checkbox" class="mt-0.5 rounded border-line text-primary focus:ring-primary" />
          <span>
            <span class="block font-medium text-on-surface">Publish what's imported</span>
            The site switches to the database right away and looks the same. Leave this off to import drafts and publish them yourself;
            the bundled files stay live until then.
          </span>
        </label>
        <div class="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" class="btn-secondary" @click="importDialog = false">Cancel</button>
          <button type="button" class="btn-primary" :disabled="importing" @click="runImport">{{ importing ? 'Importing…' : 'Import' }}</button>
        </div>
      </div>
    </AdminModal>

    <AdminDocPageEditor
      v-if="pageEdit"
      :topic="pageEdit.topic"
      :page="pageEdit.page"
      :topics="topics"
      :pages="pages"
      @saved="onPageSaved"
      @close="closePage"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { DOC_LIMITS, checkDocTopic, cleanDocList, type DocStatus, type DocsIndex } from '#shared/docs'
import { useDocs } from '~/composables/useDocs'
// Section 13 of supabase_schema.sql (tests/docs.test.ts keeps the two identical).
import docsSetupSql from '~/assets/sql/docs.sql?raw'
import {
  docsErrorMessage,
  isMissingDocsTables,
  useDocsAdmin,
  type DocPageRow,
  type DocTopicFields,
  type DocTopicRow,
} from '~/composables/useDocsAdmin'

const emit = defineEmits<{ changed: [] }>()
const { listTopics, listPages, saveTopic, setStatus, reorder, removeRow, importBundled } = useDocsAdmin()
const { docsUrl } = useDocs()

const topics = ref<DocTopicRow[]>([])
const pages = ref<DocPageRow[]>([])
const loading = ref(true)
const busy = ref(false)
const missingTables = ref(false)
const open = reactive(new Set<string>())
const liveSource = ref<DocsIndex['source'] | null>(null)
const bundledPages = ref(0)

const docsHome = computed(() => docsUrl('/'))
const docsHost = computed(() => {
  try {
    return new URL(docsHome.value, 'https://x').host
  } catch {
    return 'the docs site'
  }
})

/* --------------------------------- Notices -------------------------------- */
const notice = ref<{ ok: boolean; text: string } | null>(null)
const noticeClass = computed(() => notice.value?.ok
  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300')
const flash = (ok: boolean, text: string, ms = 5000) => {
  notice.value = { ok, text }
  setTimeout(() => { if (notice.value?.text === text) notice.value = null }, ms)
}
const statusClass = (s: DocStatus) => s === 'published'
  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'

/* ---------------------------------- Data ---------------------------------- */
const byOrder = <T extends { sort: number; title: string }>(a: T, b: T) => a.sort - b.sort || a.title.localeCompare(b.title)

/** Sections in the order of their first topic, as on the site. */
const sections = computed(() => {
  const list: { name: string; topics: DocTopicRow[] }[] = []
  for (const t of [...topics.value].sort(byOrder)) {
    let s = list.find(x => x.name === t.section)
    if (!s) list.push((s = { name: t.section, topics: [] }))
    s.topics.push(t)
  }
  return list
})
const sectionNames = computed(() => [
  ...new Set([...sections.value.map(s => s.name), 'Getting Started', 'Frameworks', 'Languages', 'Database', 'DevOps & Tools']),
])
const pagesOf = (topicId: string) => pages.value.filter(p => p.topic_id === topicId).sort(byOrder)

const loadSource = async () => {
  try {
    const [index, bundled] = await Promise.all([
      $fetch<DocsIndex>('/api/docs', { query: { t: Date.now() } }),
      $fetch<{ topics: { pages: unknown[] }[] }>('/api/docs/bundled'),
    ])
    liveSource.value = index.source
    bundledPages.value = bundled.topics.reduce((n, t) => n + t.pages.length, 0)
  } catch {
    liveSource.value = null
  }
}

const load = async () => {
  loading.value = true
  try {
    const [t, p] = await Promise.all([listTopics(), listPages()])
    topics.value = t
    pages.value = p
    missingTables.value = false
    if (open.size === 0 && t.length) open.add([...t].sort(byOrder)[0]!.id)
  } catch (e: any) {
    if (isMissingDocsTables(e)) missingTables.value = true
    else flash(false, docsErrorMessage(e))
  } finally {
    loading.value = false
  }
  loadSource()
}

/* ------------------------- First-time table setup ------------------------- */
const showSql = ref(false)
const sqlCopied = ref(false)
const copySetupSql = async () => {
  try {
    await navigator.clipboard.writeText(docsSetupSql)
    sqlCopied.value = true
    setTimeout(() => { sqlCopied.value = false }, 2500)
  } catch {
    showSql.value = true
    flash(false, 'Copying was blocked by the browser. Select the SQL below and copy it.')
  }
}
/** The project's SQL Editor when the URL is a standard <ref>.supabase.co one. */
const supabaseUrl = String(useRuntimeConfig().public.supabaseUrl || '')
const sqlEditorUrl = computed(() => {
  const project = supabaseUrl.match(/^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/i)?.[1]
  return project ? `https://supabase.com/dashboard/project/${project}/sql/new` : 'https://supabase.com/dashboard/projects'
})
const recheck = async () => {
  notice.value = null
  await load()
  if (missingTables.value) flash(false, 'The docs tables are still missing. Run the SQL, wait a few seconds, then check again.')
  else if (!notice.value) flash(true, 'Docs tables found. Import the bundled docs or start a new topic.')
}

const toggle = (id: string) => (open.has(id) ? open.delete(id) : open.add(id))

/* -------------------------------- Ordering -------------------------------- */
const run = async (fn: () => Promise<void>) => {
  busy.value = true
  try {
    await fn()
  } catch (e: any) {
    flash(false, docsErrorMessage(e))
  } finally {
    busy.value = false
  }
}

const saveTopicOrder = (list: { name: string; topics: DocTopicRow[] }[]) =>
  run(async () => {
    const flat = list.flatMap(s => s.topics)
    await reorder('doc_topics', flat)
    flat.forEach((t, i) => { t.sort = (i + 1) * 10 })
  })

const swap = <T>(arr: T[], i: number, j: number) => {
  const copy = [...arr]
  ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  return copy
}

const moveSection = (si: number, dir: -1 | 1) => saveTopicOrder(swap(sections.value, si, si + dir))
const moveTopic = (si: number, ti: number, dir: -1 | 1) =>
  saveTopicOrder(sections.value.map((s, i) => (i === si ? { ...s, topics: swap(s.topics, ti, ti + dir) } : s)))
const movePage = (t: DocTopicRow, pi: number, dir: -1 | 1) =>
  run(async () => {
    const list = swap(pagesOf(t.id), pi, pi + dir)
    await reorder('doc_pages', list)
    list.forEach((p, i) => { p.sort = (i + 1) * 10 })
  })

/* ---------------------------- Publish & delete ---------------------------- */
const togglePublished = (table: 'doc_topics' | 'doc_pages', row: DocTopicRow | DocPageRow) =>
  run(async () => {
    const next: DocStatus = row.status === 'published' ? 'draft' : 'published'
    await setStatus(table, row.id, next)
    row.status = next
    flash(true, next === 'published' ? `Published "${row.title}".` : `"${row.title}" is a draft again.`)
    emit('changed')
    loadSource()
  })

const deleteTopic = (t: DocTopicRow) => {
  const n = pagesOf(t.id).length
  if (!confirm(`Delete the topic "${t.title}"${n ? ` and its ${n} ${n === 1 ? 'page' : 'pages'}` : ''}? This cannot be undone.`)) return
  run(async () => {
    await removeRow('doc_topics', t.id)
    topics.value = topics.value.filter(x => x.id !== t.id)
    pages.value = pages.value.filter(p => p.topic_id !== t.id)
    flash(true, `Deleted "${t.title}".`)
    emit('changed')
    loadSource()
  })
}

const deletePage = (p: DocPageRow) => {
  if (!confirm(`Delete the page "${p.title}"? This cannot be undone.`)) return
  run(async () => {
    await removeRow('doc_pages', p.id)
    pages.value = pages.value.filter(x => x.id !== p.id)
    flash(true, `Deleted "${p.title}".`)
    loadSource()
  })
}

/* ------------------------------ Topic editor ------------------------------ */
type TopicForm = DocTopicFields & { id?: string }
const topicForm = ref<TopicForm | null>(null)
const topicTags = ref('')
const topicCover = ref('')
const topicSlugTouched = ref(false)
const savingTopic = ref(false)
const topicError = ref('')

const otherTopics = computed(() => [...topics.value].sort(byOrder).filter(t => t.id !== topicForm.value?.id))

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/\+/g, 'p').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, DOC_LIMITS.slug)

const autoTopicSlug = () => {
  if (topicForm.value && !topicSlugTouched.value) topicForm.value.slug = slugify(topicForm.value.title)
}

const topicIssues = computed(() => {
  const f = topicForm.value
  if (!f) return []
  const issues = checkDocTopic({
    slug: f.slug,
    title: f.title.trim(),
    description: f.description.trim(),
    section: f.section.trim(),
    icon: f.icon,
    tags: cleanDocList(topicTags.value),
    related: f.related,
    coverImage: topicCover.value || null,
  })
  if (topics.value.some(t => t.slug === f.slug && t.id !== f.id)) issues.push('Another topic already uses that slug.')
  // Only nag about empty required fields once something was typed.
  return f.title || f.slug ? issues : []
})

const openTopic = (t?: DocTopicRow) => {
  topicError.value = ''
  topicSlugTouched.value = !!t
  topicForm.value = t
    ? { id: t.id, slug: t.slug, title: t.title, description: t.description, section: t.section, icon: t.icon, tags: [...t.tags], related: [...t.related], cover_image: t.cover_image, status: t.status, sort: t.sort }
    : {
        slug: '',
        title: '',
        description: '',
        section: sections.value.at(-1)?.name ?? 'Getting Started',
        icon: 'description',
        tags: [],
        related: [],
        cover_image: null,
        status: 'draft',
        sort: topics.value.reduce((max, x) => Math.max(max, x.sort), 0) + 10,
      }
  topicTags.value = topicForm.value.tags.join(', ')
  topicCover.value = topicForm.value.cover_image ?? ''
}

const toggleRelated = (slug: string) => {
  const f = topicForm.value
  if (!f) return
  if (f.related.includes(slug)) f.related = f.related.filter(r => r !== slug)
  else if (f.related.length < DOC_LIMITS.related) f.related = [...f.related, slug]
}

const submitTopic = async () => {
  const f = topicForm.value
  if (!f || topicIssues.value.length) return
  savingTopic.value = true
  topicError.value = ''
  const { id, ...fields } = f
  const oldSlug = id ? topics.value.find(t => t.id === id)?.slug : undefined
  try {
    const row = await saveTopic(
      {
        ...fields,
        title: f.title.trim(),
        description: f.description.trim(),
        section: f.section.trim(),
        icon: f.icon || 'description',
        tags: cleanDocList(topicTags.value),
        cover_image: topicCover.value || null,
      },
      id,
    )
    const i = topics.value.findIndex(t => t.id === row.id)
    if (i >= 0) topics.value[i] = row
    else topics.value.push(row)
    // Renamed slug: keep other topics' "related" lists pointing at it.
    if (oldSlug && oldSlug !== row.slug) await renameRelated(oldSlug, row.slug)
    open.add(row.id)
    topicForm.value = null
    flash(true, `Saved "${row.title}".${id ? '' : ' Now add its first page.'}`)
    emit('changed')
    loadSource()
  } catch (e: any) {
    topicError.value = docsErrorMessage(e)
  } finally {
    savingTopic.value = false
  }
}

const renameRelated = async (from: string, to: string) => {
  for (const t of topics.value) {
    if (!t.related.includes(from)) continue
    const { id, updated_at, ...fields } = t
    const row = await saveTopic({ ...fields, related: t.related.map(r => (r === from ? to : r)) }, id)
    Object.assign(t, row)
  }
}

/* ------------------------------- Page editor ------------------------------ */
const pageEdit = ref<{ topic: DocTopicRow; page: DocPageRow | null } | null>(null)
const openPage = (topic: DocTopicRow, page: DocPageRow | null) => {
  pageEdit.value = { topic, page }
}
const onPageSaved = (row: DocPageRow) => {
  const i = pages.value.findIndex(p => p.id === row.id)
  if (i >= 0) pages.value[i] = row
  else pages.value.push(row)
  if (pageEdit.value) pageEdit.value.page = row
  loadSource()
}
const closePage = () => {
  pageEdit.value = null
}

/* --------------------------------- Import --------------------------------- */
const importDialog = ref(false)
const importPublished = ref(true)
const importing = ref(false)

const runImport = async () => {
  importing.value = true
  try {
    const r = await importBundled(importPublished.value ? 'published' : 'draft')
    importDialog.value = false
    await load()
    const parts = [`Imported ${r.topicsAdded} ${r.topicsAdded === 1 ? 'topic' : 'topics'} and ${r.pagesAdded} ${r.pagesAdded === 1 ? 'page' : 'pages'}.`]
    if (r.skipped.length) parts.push(`${r.skipped.length} already existed and were left as they are.`)
    if (r.issues.length) parts.push(`${r.issues.length} bundled ${r.issues.length === 1 ? 'file has' : 'files have'} problems: ${r.issues.slice(0, 3).join('; ')}${r.issues.length > 3 ? '…' : ''}`)
    flash(true, parts.join(' '), 10000)
    emit('changed')
  } catch (e: any) {
    flash(false, `Import stopped: ${docsErrorMessage(e)} What was imported before the error is kept; run it again to add the rest.`, 10000)
    await load()
  } finally {
    importing.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.icon-btn {
  @apply inline-flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface hover:text-on-surface disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent;
}
.status {
  @apply rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide;
}
.step-no {
  @apply flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary;
}
</style>
