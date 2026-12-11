<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[110] flex flex-col bg-background text-on-surface" role="dialog" aria-modal="true" :aria-label="heading">
      <!-- Top bar -->
      <header class="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
        <button class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface hover:text-on-surface" aria-label="Close editor" @click="close">
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
        <DocsIcon :name="topic.icon" size-class="text-[20px] text-primary" class="hidden sm:inline-flex" />
        <div class="min-w-0 flex-1">
          <p class="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <span class="truncate">{{ heading }}</span>
            <span v-if="current" class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" :class="current.status === 'published' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'">
              {{ current.status === 'published' ? 'Published' : 'Draft' }}
            </span>
          </p>
          <p class="truncate text-xs text-on-surface-variant">
            <span v-if="saving">Saving…</span>
            <span v-else-if="loadingBody">Loading…</span>
            <span v-else-if="dirty" class="text-amber-600 dark:text-amber-400">Unsaved changes</span>
            <span v-else-if="current">Saved</span>
            <span v-else>Not saved yet</span>
            <span class="hidden sm:inline"> · Ctrl+S to save</span>
          </p>
        </div>
        <a v-if="isPublished && topic.status === 'published'" :href="viewUrl" target="_blank" rel="noopener" class="btn-secondary hidden !px-3 !py-2 sm:inline-flex">
          <span class="material-symbols-outlined text-[18px]">open_in_new</span>View
        </a>
        <button v-if="!isPublished" class="btn-secondary !px-3 !py-2" :disabled="saving || loadingBody" @click="save('draft')">Save draft</button>
        <button v-else class="btn-secondary hidden !px-3 !py-2 sm:inline-flex" :disabled="saving || loadingBody" @click="save('draft')">Unpublish</button>
        <button class="btn-primary !px-3 !py-2" :disabled="saving || loadingBody" @click="save('published')">
          <span class="material-symbols-outlined text-[18px]">{{ isPublished ? 'save' : 'publish' }}</span>
          {{ isPublished ? 'Save changes' : 'Save & publish' }}
        </button>
      </header>

      <p
        v-if="message"
        class="flex shrink-0 items-center gap-2 border-b px-4 py-2 text-sm sm:px-5"
        :class="message.ok
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'"
        role="status"
      >
        <span class="material-symbols-outlined text-[18px]">{{ message.ok ? 'check_circle' : 'error' }}</span>
        <span class="flex-1">{{ message.text }}</span>
        <button class="opacity-70 hover:opacity-100" aria-label="Dismiss" @click="message = null">
          <span class="material-symbols-outlined text-[18px]">close</span>
        </button>
      </p>

      <div class="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(300px,360px)_1fr] lg:overflow-hidden">
        <!-- Fields -->
        <aside class="space-y-5 border-line p-4 sm:p-5 lg:overflow-y-auto lg:border-r">
          <label class="block">
            <span class="label">Title *</span>
            <input v-model="form.title" required :maxlength="DOC_LIMITS.title" class="input" placeholder="Installation" @input="autoSlug" />
          </label>
          <label class="block">
            <span class="label">Slug * <span class="font-normal text-on-surface-variant">(the address: /{{ topic.slug }}/{{ form.slug || '…' }})</span></span>
            <input v-model.trim="form.slug" required :maxlength="DOC_LIMITS.slug" class="input font-mono" placeholder="installation" @input="slugTouched = true" />
          </label>
          <label class="block">
            <span class="label flex justify-between">
              <span>Summary</span>
              <span class="font-normal tabular-nums text-on-surface-variant">{{ form.summary.length }}/{{ DOC_LIMITS.summary }}</span>
            </span>
            <textarea v-model="form.summary" rows="3" :maxlength="DOC_LIMITS.summary" class="input" placeholder="One or two sentences: shown under the title, in search and in link previews."></textarea>
          </label>

          <div class="rounded-xl border border-line bg-surface/60 p-4 text-sm">
            <p class="font-medium">Position</p>
            <p class="mt-1 text-on-surface-variant">
              <template v-if="isOverview">The topic's <strong class="text-on-surface">overview</strong>: the first page, with the big header.</template>
              <template v-else>Page {{ position }} of “{{ topic.title }}”. Reorder pages with the arrows in the list.</template>
            </p>
          </div>

          <div v-if="issues.length || linkWarnings.length" class="space-y-2" aria-live="polite">
            <p v-for="i in issues" :key="i" class="flex gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
              <span class="material-symbols-outlined text-[18px]">error</span>{{ i }}
            </p>
            <p v-for="w in linkWarnings" :key="w" class="flex gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
              <span class="material-symbols-outlined text-[18px]">link_off</span>{{ w }}
            </p>
          </div>

          <details class="rounded-xl border border-line p-4 text-sm">
            <summary class="cursor-pointer font-medium">Writing guide</summary>
            <ul class="mt-3 list-disc space-y-1.5 pl-5 text-on-surface-variant">
              <li>Start with a short intro paragraph, then <code class="font-mono">## Sections</code>. They make “On this page”.</li>
              <li>Don't add a <code class="font-mono"># Title</code>: the title field is shown above the page.</li>
              <li>Link to other docs with <code class="font-mono">[Widgets](/flutter/widgets)</code>.</li>
              <li>Name the language of every code block: <code class="font-mono">```dart</code>. Shell blocks (<code class="font-mono">bash</code>, <code class="font-mono">powershell</code>) get a terminal frame.</li>
              <li>Use the toolbar for steps, cards and note boxes.</li>
            </ul>
          </details>
        </aside>

        <!-- Body -->
        <section class="flex min-h-[70vh] flex-col lg:min-h-0" aria-label="Page body">
          <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-4 py-2 sm:px-6">
            <div class="flex rounded-lg bg-surface p-0.5" role="tablist" aria-label="Body view">
              <button
                v-for="t in viewTabs"
                :key="t.key"
                role="tab"
                class="rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
                :class="view === t.key ? 'bg-background text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                :aria-selected="view === t.key"
                @click="view = t.key"
              >{{ t.label }}</button>
            </div>
            <span class="hidden text-xs text-on-surface-variant xl:inline">{{ stats.words }} words · {{ stats.sections }} sections</span>

            <div class="ml-auto flex flex-wrap gap-1.5">
              <button
                v-for="s in snippets"
                :key="s.label"
                type="button"
                class="btn-secondary !px-2.5 !py-1.5 !text-xs"
                :title="s.hint"
                @click="insert(s.text)"
              >
                <span class="material-symbols-outlined text-[16px]">{{ s.icon }}</span>{{ s.label }}
              </button>
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" :disabled="uploading" @click="imageInput?.click()">
                <Icon v-if="uploading" name="mdi:loading" class="animate-spin" />
                <span v-else class="material-symbols-outlined text-[16px]">image</span>
                {{ uploading ? 'Uploading…' : 'Image' }}
              </button>
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" title="Read a .md file: its frontmatter and # title fill the fields" @click="fileInput?.click()">
                <span class="material-symbols-outlined text-[16px]">upload_file</span>Import .md
              </button>
            </div>
            <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" @change="onImagePicked" />
            <input ref="fileInput" type="file" accept=".md,.markdown,text/markdown,text/plain" class="hidden" @change="onFilePicked" />
          </div>

          <!-- Write -->
          <div v-show="view === 'write'" class="flex min-h-0 flex-1 flex-col">
            <textarea
              ref="bodyArea"
              v-model="form.body"
              class="min-h-[60vh] w-full flex-1 resize-none border-0 bg-transparent px-4 py-4 font-mono text-[13.5px] leading-relaxed focus:ring-0 sm:px-6 lg:min-h-0"
              :placeholder="loadingBody ? 'Loading…' : 'Intro paragraph…\n\n## First section\n\nText, lists, tables and code blocks.'"
              :disabled="loadingBody"
              spellcheck="false"
              aria-label="Page body (Markdown)"
              @dragover.prevent
              @drop="onDrop"
              @paste="onPaste"
            ></textarea>
            <p class="shrink-0 border-t border-line px-4 py-2 text-xs text-on-surface-variant sm:px-6">
              Markdown. Drop or paste an image to upload it at the cursor.
              <button v-if="!form.body.trim()" type="button" class="font-medium text-primary hover:underline" @click="useTemplate">Start from a template</button>
            </p>
          </div>

          <!-- Preview -->
          <div v-if="view === 'preview'" class="min-h-0 flex-1 overflow-y-auto">
            <article class="mx-auto max-w-3xl px-4 py-8 sm:px-8">
              <p class="flex items-center gap-2 text-sm font-semibold text-primary">
                <DocsIcon :name="topic.icon" size-class="text-[18px]" />{{ topic.title }}
              </p>
              <h1 class="mt-2 text-3xl font-bold tracking-tight">{{ isOverview ? topic.title : form.title || 'Untitled page' }}</h1>
              <p class="mt-3 text-lg text-on-surface-variant">{{ (isOverview && topic.description) || form.summary || 'No summary yet.' }}</p>
              <div v-if="preview.html" class="doc-prose mt-8" @click="onPreviewClick" v-html="preview.html"></div>
              <p v-else class="mt-8 text-sm text-on-surface-variant">Nothing to preview yet.</p>
            </article>
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { DOC_INTERNAL_LINK, DOC_LIMITS, checkDocPage, parseDocFile, type DocStatus } from '#shared/docs'
import { renderMarkdown } from '#shared/markdown'
import { useAdmin } from '~/composables/useAdmin'
import { useDocs } from '~/composables/useDocs'
import { docsErrorMessage, useDocsAdmin, type DocPageRow, type DocTopicRow } from '~/composables/useDocsAdmin'
import '~/assets/css/doc-prose.css'

const props = defineProps<{
  topic: DocTopicRow
  /** The page to edit; null for a new page. */
  page: DocPageRow | null
  /** Every topic and page, to check links and find this page's position. */
  topics: DocTopicRow[]
  pages: DocPageRow[]
}>()
const emit = defineEmits<{ close: []; saved: [row: DocPageRow] }>()

const { savePage, getPageBody } = useDocsAdmin()
const { uploadImage } = useAdmin()
const { docsUrl } = useDocs()

const current = ref<DocPageRow | null>(props.page)
const form = reactive({ title: props.page?.title ?? '', slug: props.page?.slug ?? '', summary: props.page?.summary ?? '', body: '' })
const saved = ref(JSON.stringify(form))
const slugTouched = ref(!!props.page)
const loadingBody = ref(!!props.page)
const saving = ref(false)
const message = ref<{ ok: boolean; text: string } | null>(null)
const view = ref<'write' | 'preview'>('write')
const viewTabs = [{ key: 'write', label: 'Write' }, { key: 'preview', label: 'Preview' }] as const

const bodyArea = ref<HTMLTextAreaElement | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

const dirty = computed(() => JSON.stringify(form) !== saved.value)
const isPublished = computed(() => current.value?.status === 'published')
const heading = computed(() => `${props.topic.title} · ${form.title || (current.value ? current.value.title : 'New page')}`)
const viewUrl = computed(() => docsUrl(`/${props.topic.slug}/${current.value?.slug ?? form.slug}`))

const siblings = computed(() => props.pages.filter(p => p.topic_id === props.topic.id))
const position = computed(() => {
  const i = current.value ? siblings.value.findIndex(p => p.id === current.value!.id) : -1
  return i >= 0 ? i + 1 : siblings.value.length + 1
})
const isOverview = computed(() => position.value === 1)

const issues = computed(() => [
  ...checkDocPage({ slug: form.slug, title: form.title.trim(), summary: form.summary.trim(), body: form.body }),
  ...(siblings.value.some(p => p.slug === form.slug && p.id !== current.value?.id) ? ['This topic already has a page with that slug.'] : []),
])

/** Links to docs that don't exist (yet): a warning, since the page may be written next. */
const linkWarnings = computed(() => {
  const known = new Set(props.topics.map(t => `/${t.slug}`))
  for (const p of props.pages) {
    const t = props.topics.find(x => x.id === p.topic_id)
    if (t) known.add(`/${t.slug}/${p.slug}`)
  }
  if (form.slug) known.add(`/${props.topic.slug}/${form.slug}`)
  const missing = new Set<string>()
  for (const m of form.body.matchAll(/\]\((\/[^)\s]*)\)/g)) {
    const url = m[1]!
    if (!DOC_INTERNAL_LINK.test(url)) continue
    const path = url.replace(/#.*$/, '').replace(/\/$/, '')
    if (path && !known.has(path)) missing.add(path)
  }
  return [...missing].map(p => `${p} isn't a page here yet.`)
})

const stats = computed(() => ({
  words: form.body.trim() ? form.body.trim().split(/\s+/).length : 0,
  sections: (form.body.match(/^##\s/gm) ?? []).length,
}))

const preview = computed(() => (view.value === 'preview' ? renderMarkdown(form.body, { mode: 'doc' }) : { html: '' }))

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, DOC_LIMITS.slug)

const autoSlug = () => {
  if (!slugTouched.value) form.slug = slugify(form.title)
}

/* ------------------------------- Inserting ------------------------------- */

const firstOther = computed(() => props.topics.find(t => t.id !== props.topic.id)?.slug ?? props.topic.slug)
const snippets = computed(() => [
  {
    label: 'Steps',
    icon: 'format_list_numbered',
    hint: 'Numbered steps; a code block inside sits beside them on wide screens',
    text: ':::steps\n1. **First step**\n   What to do and why.\n2. **Second step**\n   What to do next.\n\n```bash\n# The commands for these steps\n```\n:::',
  },
  {
    label: 'Cards',
    icon: 'grid_view',
    hint: 'A grid of linked cards (:icon: is a Material Symbols name)',
    text: `:::cards\n- :menu_book: [Page title](/${props.topic.slug}/page-slug) One line about the page.\n- :hub: [Another topic](/${firstOther.value}) One line about it.\n:::`,
  },
  { label: 'Note', icon: 'info', hint: 'A note box (also :::info, :::tip, :::warning, :::danger)', text: ':::note\nSomething worth knowing.\n:::' },
  { label: 'Tip', icon: 'lightbulb', hint: 'A tip box with a title', text: ':::tip Good to know\nA shortcut or a better way.\n:::' },
  { label: 'Warning', icon: 'warning', hint: 'A warning box with a title', text: ':::warning Careful\nWhat can go wrong.\n:::' },
  { label: 'Code', icon: 'code', hint: 'A code block', text: '```dart\n// code\n```' },
])

/** Put `text` on its own paragraph at the cursor. */
const insert = (text: string) => {
  view.value = 'write'
  const area = bodyArea.value
  const pos = area?.selectionStart ?? form.body.length
  const before = form.body.slice(0, pos).replace(/\s*$/, '')
  const after = form.body.slice(pos).replace(/^\s*/, '')
  form.body = [before, text, after].filter(Boolean).join('\n\n') + (after ? '' : '\n')
  const caret = (before ? before.length + 2 : 0) + text.length
  requestAnimationFrame(() => {
    area?.focus()
    area?.setSelectionRange(caret, caret)
  })
}

const useTemplate = () => {
  form.body = [
    `${form.summary.trim() || 'What this page covers, in a sentence or two.'}`,
    '## Getting started',
    ':::steps\n1. **Install**\n   What to install and where to get it.\n2. **Create a project**\n   The first command to run.\n\n```bash\n# Commands\n```\n:::',
    '## Core concepts',
    'Explain the ideas the rest of the page builds on.',
    ':::tip\nA tip the reader will thank you for.\n:::',
    '## Next steps',
    `- [Another page](/${props.topic.slug})`,
  ].join('\n\n') + '\n'
}

const uploadAtCursor = async (file?: File | null) => {
  if (!file) return
  uploading.value = true
  try {
    const url = await uploadImage(file, `docs/${props.topic.slug}`)
    const alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'image'
    insert(`![${alt}](${url})`)
  } catch (e: any) {
    message.value = { ok: false, text: e.message }
  } finally {
    uploading.value = false
    if (imageInput.value) imageInput.value.value = ''
  }
}
const onImagePicked = (e: Event) => uploadAtCursor((e.target as HTMLInputElement).files?.[0])
const onDrop = (e: DragEvent) => {
  const file = [...(e.dataTransfer?.files ?? [])].find(f => f.type.startsWith('image/'))
  if (file) {
    e.preventDefault()
    uploadAtCursor(file)
  }
}
const onPaste = (e: ClipboardEvent) => {
  const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'))
  if (file) {
    e.preventDefault()
    uploadAtCursor(file)
  }
}

/** Read a page file (frontmatter + Markdown, as in content/docs) into the form. */
const onFilePicked = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > DOC_LIMITS.bodyChars * 2) {
    message.value = { ok: false, text: 'That file is too large for a docs page.' }
    return
  }
  if (form.body.trim() && !confirm('Replace the current text with this file?')) return
  const parsed = parseDocFile(await file.text())
  form.body = parsed.body
  if (parsed.title) form.title = parsed.title
  if (parsed.summary) form.summary = parsed.summary
  if (!slugTouched.value) form.slug = slugify(form.title || file.name.replace(/\.[^.]+$/, ''))
  message.value = { ok: true, text: `Read ${file.name}. Check the fields, then save.` }
}

/** Links in the preview stay in the editor. */
const onPreviewClick = (e: MouseEvent) => {
  if ((e.target as HTMLElement).closest('a, button')) e.preventDefault()
}

/* --------------------------------- Saving -------------------------------- */

const save = async (status: DocStatus) => {
  if (saving.value || loadingBody.value) return
  if (issues.value.length) {
    message.value = { ok: false, text: issues.value[0]! }
    return
  }
  saving.value = true
  message.value = null
  try {
    const row = await savePage(
      {
        topic_id: props.topic.id,
        slug: form.slug,
        title: form.title.trim(),
        summary: form.summary.trim(),
        body: form.body.replace(/\r\n?/g, '\n'),
        status,
        sort: current.value?.sort ?? (siblings.value.reduce((max, p) => Math.max(max, p.sort), 0) + 10),
      },
      current.value?.id,
    )
    current.value = row
    form.title = row.title
    form.summary = row.summary
    saved.value = JSON.stringify(form)
    slugTouched.value = true
    emit('saved', row)
    const live = status === 'published' && props.topic.status === 'published'
    message.value = {
      ok: true,
      text: live
        ? 'Saved and published. The docs site shows it within 30 seconds.'
        : status === 'published'
          ? 'Saved. It goes live when the topic is published too.'
          : 'Saved as a draft. Only admins can see it.',
    }
  } catch (e: any) {
    message.value = { ok: false, text: docsErrorMessage(e) }
  } finally {
    saving.value = false
  }
}

const close = () => {
  if (dirty.value && !confirm('Discard your unsaved changes?')) return
  emit('close')
}

const onKey = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    save(current.value?.status ?? 'draft')
  } else if (e.key === 'Escape' && !e.defaultPrevented) {
    close()
  }
}

const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (dirty.value) e.preventDefault()
}

watch(view, v => {
  if (v === 'write') requestAnimationFrame(() => bodyArea.value?.focus())
})

onMounted(async () => {
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  window.addEventListener('beforeunload', onBeforeUnload)
  if (props.page) {
    try {
      form.body = await getPageBody(props.page.id)
      saved.value = JSON.stringify(form)
      loadingBody.value = false
    } catch (e: any) {
      // Stay in the loading state: saving now would replace the stored text with an empty page.
      message.value = { ok: false, text: `Couldn't load the page, so it can't be edited: ${docsErrorMessage(e)}` }
    }
  } else {
    saved.value = JSON.stringify(form)
  }
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeunload', onBeforeUnload)
})
</script>
