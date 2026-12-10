<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[110] flex flex-col bg-background text-on-surface" role="dialog" aria-modal="true" :aria-label="heading">
      <!-- Top bar -->
      <header class="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
        <button class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface hover:text-on-surface" aria-label="Close editor" @click="close">
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
        <div class="min-w-0 flex-1">
          <p class="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <span class="truncate">{{ heading }}</span>
            <span v-if="current" class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" :class="statusStyle[current.status]">{{ statusLabel[current.status] }}</span>
          </p>
          <p class="truncate text-xs text-on-surface-variant">
            <span v-if="saving">Saving…</span>
            <span v-else-if="dirty" class="text-amber-600 dark:text-amber-400">Unsaved changes</span>
            <span v-else-if="current">Saved · v{{ current.version }}</span>
            <span v-else>Not saved yet</span>
            <span class="hidden sm:inline"> · Ctrl+S to save</span>
          </p>
        </div>

        <button
          v-if="blockingCount"
          class="hidden items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 md:inline-flex"
          @click="showChecks"
        >
          <span class="material-symbols-outlined text-[16px]">error</span>{{ blockingCount }} to fix
        </button>
        <a v-if="isPublished && current" :href="viewUrl" target="_blank" rel="noopener" class="btn-secondary hidden !px-3 !py-2 sm:inline-flex">
          <span class="material-symbols-outlined text-[18px]">open_in_new</span>View
        </a>
        <button v-if="!isPublished" class="btn-secondary !px-3 !py-2" :disabled="saving" @click="save(false)">
          {{ current?.status === 'archived' ? 'Save' : 'Save draft' }}
        </button>
        <button class="btn-primary !px-3 !py-2" :disabled="saving" @click="save(!isPublished)">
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

      <div class="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(320px,400px)_1fr] lg:overflow-hidden">
        <!-- Fields -->
        <aside class="space-y-5 border-line p-4 sm:p-5 lg:overflow-y-auto lg:border-r">
          <label class="block">
            <span class="label">Title *</span>
            <input id="skill-title" v-model="form.title" class="input" maxlength="160" placeholder="Nuxt Development" @input="autoSlug" />
            <span v-if="fieldIssue('title')" class="mt-1.5 block text-xs text-rose-600 dark:text-rose-400">{{ fieldIssue('title') }}</span>
          </label>

          <div>
            <label class="label" for="skill-slug">Slug *</label>
            <div class="flex items-stretch overflow-hidden rounded-lg border border-line focus-within:border-primary">
              <span class="flex max-w-[45%] items-center truncate border-r border-line bg-surface px-2.5 text-xs text-on-surface-variant" :title="slugPrefix">{{ slugPrefix }}</span>
              <input
                id="skill-slug"
                v-model="form.slug"
                class="min-w-0 flex-1 border-0 bg-transparent px-2.5 py-2 font-mono text-sm focus:ring-0"
                maxlength="64"
                placeholder="nuxt-development"
                spellcheck="false"
                @input="slugTouched = true"
                @blur="form.slug = slugify(form.slug)"
              />
            </div>
            <span v-if="fieldIssue('slug')" class="mt-1.5 block text-xs text-rose-600 dark:text-rose-400">{{ fieldIssue('slug') }}</span>
            <span v-else-if="slugMoved" class="mt-1.5 block text-xs text-amber-600 dark:text-amber-400">Links to /{{ current?.slug }} will stop working.</span>
            <span v-else class="mt-1.5 block text-xs text-on-surface-variant">Also the <code class="font-mono">name</code> in SKILL.md.</span>
          </div>

          <label class="block">
            <span class="flex items-baseline justify-between gap-2">
              <span class="label">Description *</span>
              <span class="text-xs tabular-nums" :class="form.description.length > SKILL_DESCRIPTION_MAX ? 'text-rose-600' : 'text-on-surface-variant'">
                {{ form.description.length }} / {{ SKILL_DESCRIPTION_MAX }}
              </span>
            </span>
            <textarea id="skill-description" v-model="form.description" rows="4" class="input" placeholder="What the skill does and when an agent should use it."></textarea>
            <span v-if="fieldIssue('description')" class="mt-1.5 block text-xs text-rose-600 dark:text-rose-400">{{ fieldIssue('description') }}</span>
            <span v-else class="mt-1.5 block text-xs text-on-surface-variant">Agents read this to decide when to use the skill.</span>
          </label>

          <div>
            <label class="label" for="skill-category">Category</label>
            <select id="skill-category" v-model="form.categoryId" class="input">
              <option :value="null">No category</option>
              <option v-for="c in categoryOptions" :key="c.id" :value="c.id">{{ c.name }}</option>
              <option :value="NEW_CATEGORY">+ New category…</option>
            </select>
            <input
              v-if="form.categoryId === NEW_CATEGORY"
              ref="newCategoryInput"
              v-model="newCategory"
              class="input mt-2"
              maxlength="60"
              placeholder="Name of the new category"
            />
            <span v-if="fieldIssue('category')" class="mt-1.5 block text-xs text-rose-600 dark:text-rose-400">{{ fieldIssue('category') }}</span>
            <span v-else-if="form.categoryId === NEW_CATEGORY" class="mt-1.5 block text-xs text-on-surface-variant">Created when you save.</span>
          </div>

          <div>
            <label class="label" for="skill-tags">Tags</label>
            <div class="flex flex-wrap items-center gap-1.5 rounded-lg border border-line px-2 py-1.5 focus-within:border-primary">
              <span v-for="(t, i) in form.tags" :key="t" class="inline-flex items-center gap-1 rounded-md bg-surface py-0.5 pl-2 pr-1 text-xs">
                {{ t }}
                <button type="button" class="rounded text-on-surface-variant hover:text-rose-600" :aria-label="`Remove ${t}`" @click="form.tags.splice(i, 1)">
                  <span class="material-symbols-outlined text-[14px]">close</span>
                </button>
              </span>
              <input
                id="skill-tags"
                v-model="tagDraft"
                class="min-w-[4rem] flex-1 border-0 bg-transparent p-1 text-sm focus:ring-0"
                :placeholder="form.tags.length ? '' : 'Nuxt, Vue, TypeScript'"
                @keydown="onTagKey"
                @blur="addTags(tagDraft)"
              />
            </div>
            <div v-if="tagSuggestions.length" class="mt-2 flex flex-wrap gap-1">
              <button
                v-for="t in tagSuggestions"
                :key="t"
                type="button"
                class="rounded-md border border-dashed border-line px-2 py-0.5 text-xs text-on-surface-variant hover:border-primary hover:text-on-surface"
                @mousedown.prevent
                @click="addTags(t)"
              >
                + {{ t }}
              </button>
            </div>
            <span v-if="fieldIssue('tags')" class="mt-1.5 block text-xs text-rose-600 dark:text-rose-400">{{ fieldIssue('tags') }}</span>
            <span v-else class="mt-1.5 block text-xs text-on-surface-variant">Enter or comma to add.</span>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <label class="block">
              <span class="label">Version *</span>
              <input id="skill-version" v-model="form.version" class="input font-mono" placeholder="1.0.0" spellcheck="false" />
            </label>
            <label class="block">
              <span class="label">Author</span>
              <input v-model="form.author" class="input" maxlength="120" />
            </label>
            <div class="col-span-2 -mt-1 flex flex-wrap items-center gap-1.5">
              <span class="text-xs text-on-surface-variant">Bump{{ current ? ` v${current.version}` : '' }}:</span>
              <button v-for="part in (['patch', 'minor', 'major'] as const)" :key="part" type="button" class="rounded-md border border-line px-2 py-0.5 font-mono text-xs hover:border-primary" @click="bump(part)">
                {{ bumpVersion(current?.version ?? form.version, part) }}
              </button>
            </div>
            <span v-if="fieldIssue('version')" class="col-span-2 block text-xs text-rose-600 dark:text-rose-400">{{ fieldIssue('version') }}</span>
            <span v-else-if="overwritesVersion" class="col-span-2 block text-xs text-amber-600 dark:text-amber-400">
              Saving replaces the copy of v{{ form.version }} in History. Bump the version to keep it.
            </span>
          </div>

          <label class="block">
            <span class="label">What changed <span class="font-normal text-on-surface-variant">(optional)</span></span>
            <input v-model="form.changeNotes" class="input" maxlength="500" :placeholder="current ? 'Added examples for server routes' : 'First version'" />
            <span class="mt-1.5 block text-xs text-on-surface-variant">Kept with this version in History.</span>
          </label>

          <div>
            <span class="label">Cover image <span class="font-normal text-on-surface-variant">(optional)</span></span>
            <AdminImageUpload v-model="form.coverImage" folder="skills" />
          </div>

          <div class="space-y-2">
            <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 hover:bg-surface">
              <input v-model="form.isPublic" type="checkbox" class="mt-0.5 rounded border-line text-primary focus:ring-primary" />
              <span>
                <span class="block text-sm font-medium">Listed</span>
                <span class="block text-xs text-on-surface-variant">In lists, search and the sitemap. Unlisted skills open only by link.</span>
              </span>
            </label>
            <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 hover:bg-surface">
              <input v-model="form.featured" type="checkbox" class="mt-0.5 rounded border-line text-primary focus:ring-primary" />
              <span>
                <span class="block text-sm font-medium">Featured</span>
                <span class="block text-xs text-on-surface-variant">Shown first on the skills home page.</span>
              </span>
            </label>
          </div>

          <!-- Checks -->
          <section ref="checksEl" class="rounded-xl border border-line p-4" aria-labelledby="skill-checks">
            <h3 id="skill-checks" class="flex items-center gap-2 text-sm font-semibold">
              <span class="material-symbols-outlined text-[18px]" :class="readyToPublish ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'">
                {{ readyToPublish ? 'verified' : 'checklist' }}
              </span>
              {{ readyToPublish ? 'Ready to publish' : 'Checks' }}
            </h3>

            <template v-for="group in checkGroups" :key="group.title">
              <div v-if="group.items.length" class="mt-3">
                <p class="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{{ group.title }}</p>
                <ul class="mt-1.5 space-y-1">
                  <li v-for="(issue, i) in group.items" :key="i">
                    <button type="button" class="flex w-full items-start gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-surface" @click="focusField(issue.field)">
                      <span class="material-symbols-outlined mt-px text-[16px]" :class="group.tone">{{ group.icon }}</span>
                      <span>{{ issue.message }}</span>
                    </button>
                  </li>
                </ul>
              </div>
            </template>

            <div class="mt-3">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Recommended sections</p>
              <ul class="mt-1.5 grid grid-cols-2 gap-1">
                <li v-for="s in check.sections" :key="s.name" class="flex items-center gap-1.5 text-sm" :class="s.present ? '' : 'text-on-surface-variant'">
                  <span class="material-symbols-outlined text-[16px]" :class="s.present ? 'text-emerald-600 dark:text-emerald-400' : ''">
                    {{ s.present ? 'check_circle' : 'radio_button_unchecked' }}
                  </span>
                  {{ s.name }}
                </li>
              </ul>
            </div>
          </section>
        </aside>

        <!-- Body -->
        <section class="flex min-h-[75vh] flex-col lg:min-h-0">
          <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:px-5">
            <div class="flex rounded-lg bg-surface p-0.5" role="tablist" aria-label="Body view">
              <button
                v-for="t in viewTabs"
                :key="t.key"
                role="tab"
                class="rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
                :class="view === t.key ? 'bg-background text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                :aria-selected="view === t.key"
                @click="view = t.key"
              >
                {{ t.label }}
              </button>
            </div>
            <span class="hidden text-xs text-on-surface-variant xl:inline">{{ stats.words }} words · {{ stats.sections }} sections · {{ stats.minutes }} min read</span>

            <div class="ml-auto flex flex-wrap gap-1.5">
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" @click="useTemplate">
                <span class="material-symbols-outlined text-[16px]">article</span>Template
              </button>
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" @click="fileInput?.click()">
                <span class="material-symbols-outlined text-[16px]">upload_file</span>Import SKILL.md
              </button>
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" :disabled="uploading" @click="imageInput?.click()">
                <Icon v-if="uploading" name="mdi:loading" class="animate-spin" />
                <span v-else class="material-symbols-outlined text-[16px]">image</span>
                {{ uploading ? 'Uploading…' : 'Image' }}
              </button>
            </div>
            <input ref="fileInput" type="file" accept=".md,.markdown,text/markdown,text/plain" class="hidden" @change="onFilePicked" />
            <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="hidden" @change="onImagePicked" />
          </div>

          <!-- Write -->
          <div v-show="view === 'write'" class="flex min-h-0 flex-1 flex-col">
            <textarea
              id="skill-content"
              ref="contentArea"
              v-model="form.content"
              class="min-h-[60vh] w-full flex-1 resize-none border-0 bg-transparent px-4 py-4 font-mono text-[13.5px] leading-relaxed focus:ring-0 sm:px-6 lg:min-h-0"
              placeholder="## Purpose&#10;&#10;What this skill helps the agent do…"
              spellcheck="false"
              aria-label="Skill instructions (Markdown)"
              @dragover.prevent
              @drop="onDrop"
              @paste="onPaste"
            ></textarea>
            <p class="shrink-0 border-t border-line px-4 py-2 text-xs text-on-surface-variant sm:px-6">
              Markdown. The <code class="font-mono"># Title</code> heading and the frontmatter come from the fields.
              Drop or paste an image to upload it. Paste a whole SKILL.md to read it in.
            </p>
            <p v-if="fieldIssue('content')" class="shrink-0 px-4 pb-2 text-sm text-rose-600 dark:text-rose-400 sm:px-6">{{ fieldIssue('content') }}</p>
          </div>

          <!-- Preview -->
          <div v-if="view === 'preview'" class="min-h-0 flex-1 overflow-y-auto">
            <div class="mx-auto max-w-3xl px-4 py-8 sm:px-8">
              <p class="text-xs font-semibold uppercase tracking-wider text-primary">{{ categoryName || 'No category' }}</p>
              <h1 class="mt-2 text-3xl font-semibold tracking-tight">{{ form.title || 'Untitled skill' }}</h1>
              <p class="mt-3 text-on-surface-variant">{{ form.description || 'No description yet.' }}</p>
              <div v-if="form.tags.length" class="mt-4 flex flex-wrap gap-1.5">
                <span v-for="t in form.tags" :key="t" class="chip">{{ t }}</span>
              </div>
              <img v-if="form.coverImage" :src="form.coverImage" alt="" class="mt-6 aspect-[16/9] w-full rounded-xl border border-line object-cover" />
              <div v-if="previewHtml" class="skill-prose mt-8" v-html="previewHtml"></div>
              <p v-else class="mt-8 text-sm text-on-surface-variant">Nothing to preview yet.</p>
            </div>
          </div>

          <!-- SKILL.md -->
          <div v-if="view === 'file'" class="flex min-h-0 flex-1 flex-col">
            <div class="flex shrink-0 items-center gap-2 px-4 pt-3 sm:px-6">
              <p class="mr-auto text-xs text-on-surface-variant">The file agents download once this is saved and published.</p>
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" @click="copyFile">
                <span class="material-symbols-outlined text-[16px]">{{ copied ? 'check' : 'content_copy' }}</span>{{ copied ? 'Copied' : 'Copy' }}
              </button>
              <button type="button" class="btn-secondary !px-2.5 !py-1.5 !text-xs" @click="downloadFile">
                <span class="material-symbols-outlined text-[16px]">download</span>Download
              </button>
            </div>
            <pre class="m-4 min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-4 font-mono text-[12.5px] leading-relaxed sm:mx-6">{{ fileText }}</pre>
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { AdminSkill, AdminSkillCategory, SkillInput, SkillStatus } from '#shared/skills'
import {
  SKILL_DESCRIPTION_MAX,
  buildSkillFile,
  bumpVersion,
  cleanTags,
  parseSkillFile,
  skillStats,
  skillTemplate,
  slugify,
  splitTitle,
  validateSkill,
  type SkillField,
  type SkillIssue,
} from '#shared/skillFormat'
import { renderMarkdown } from '#shared/markdown'
import { SkillApiError, useSkillAdmin } from '~/composables/useSkillAdmin'
import { useAdmin } from '~/composables/useAdmin'
import { useAgentSkills } from '~/composables/useAgentSkills'
import '~/assets/css/skill-prose.css'

const props = defineProps<{
  /** The skill to edit; null for a new one. */
  skill: AdminSkill | null
  categories: AdminSkillCategory[]
  /** Every tag used so far, for suggestions. */
  tags: string[]
  /** A saved SKILL.md (from History) to load into the form. */
  restore?: { version: string; content: string } | null
}>()
const emit = defineEmits<{ close: []; saved: [skill: AdminSkill]; 'categories-changed': [] }>()

const { create, update, saveCategory } = useSkillAdmin()
const { uploadImage } = useAdmin()
const { skillsUrl } = useAgentSkills()

const NEW_CATEGORY = '__new__'

const statusLabel: Record<SkillStatus, string> = { draft: 'Draft', published: 'Published', archived: 'Archived' }
const statusStyle: Record<SkillStatus, string> = {
  draft: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  published: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  archived: 'bg-zinc-500/10 text-on-surface-variant',
}

/* --------------------------------- State --------------------------------- */

interface Form {
  title: string
  slug: string
  description: string
  categoryId: string | null
  content: string
  version: string
  tags: string[]
  coverImage: string
  isPublic: boolean
  featured: boolean
  author: string
  changeNotes: string
}

/** The template without its "# Title" line: the title comes from the field. */
const templateBody = () => skillTemplate().replace(/^# .*\n+/, '')

const formFrom = (s: AdminSkill | null): Form => s
  ? {
      title: s.title,
      slug: s.slug,
      description: s.description,
      categoryId: s.categoryId,
      content: s.content,
      version: s.version,
      tags: [...s.tags],
      coverImage: s.coverImage ?? '',
      isPublic: s.isPublic,
      featured: s.featured,
      author: s.author,
      changeNotes: '',
    }
  : {
      title: '',
      slug: '',
      description: '',
      categoryId: null,
      content: templateBody(),
      version: '1.0.0',
      tags: [],
      coverImage: '',
      isPublic: true,
      featured: false,
      author: 'Nheb Panha',
      changeNotes: '',
    }

const current = ref<AdminSkill | null>(props.skill)
const form = reactive<Form>(formFrom(props.skill))
const newCategory = ref('')
/** Categories created from this editor, until the parent's list includes them. */
const createdCategories = ref<AdminSkillCategory[]>([])

const fingerprint = () => JSON.stringify([form, form.categoryId === NEW_CATEGORY ? newCategory.value : ''])
const baseline = ref(fingerprint())
const dirty = computed(() => fingerprint() !== baseline.value)

const slugTouched = ref(!!props.skill)
const tagDraft = ref('')
const view = ref<'write' | 'preview' | 'file'>('write')
const viewTabs = [
  { key: 'write', label: 'Write' },
  { key: 'preview', label: 'Preview' },
  { key: 'file', label: 'SKILL.md' },
] as const

const saving = ref(false)
const uploading = ref(false)
const copied = ref(false)
const message = ref<{ ok: boolean; text: string } | null>(null)
const serverIssues = ref<SkillIssue[]>([])
const attempted = ref<'save' | 'publish' | null>(null)

const contentArea = ref<HTMLTextAreaElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const newCategoryInput = ref<HTMLInputElement | null>(null)
const checksEl = ref<HTMLElement | null>(null)

/* ------------------------------ Derived values ----------------------------- */

const isPublished = computed(() => current.value?.status === 'published')
const heading = computed(() => form.title.trim() || (current.value ? 'Untitled skill' : 'New skill'))

const categoryOptions = computed(() => {
  const all = [...props.categories]
  for (const c of createdCategories.value) if (!all.some(x => x.id === c.id)) all.push(c)
  return all.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
})

const categoryName = computed(() =>
  form.categoryId === NEW_CATEGORY
    ? newCategory.value.trim()
    : categoryOptions.value.find(c => c.id === form.categoryId)?.name ?? ''
)

const check = computed(() => validateSkill({ ...form, category: categoryName.value }))
const readyToPublish = computed(() => !check.value.errors.length && !check.value.publishErrors.length)

/** Issues that stop the main button (publish rules apply once a skill is published). */
const blockingCount = computed(() => check.value.errors.length + check.value.publishErrors.length)

const checkGroups = computed(() => [
  { title: 'From the server', items: serverIssues.value, icon: 'error', tone: 'text-rose-600 dark:text-rose-400' },
  { title: 'Needed to save', items: check.value.errors, icon: 'error', tone: 'text-rose-600 dark:text-rose-400' },
  { title: 'Needed to publish', items: check.value.publishErrors, icon: 'pending', tone: 'text-amber-600 dark:text-amber-400' },
  { title: 'Suggestions', items: check.value.warnings, icon: 'info', tone: 'text-on-surface-variant' },
])

/** The first problem with a field, once a save was tried (or the server reported it). */
const fieldIssue = (field: SkillField) => {
  const local = attempted.value
    ? [...check.value.errors, ...(attempted.value === 'publish' || isPublished.value ? check.value.publishErrors : [])]
    : []
  return [...serverIssues.value, ...local].find(i => i.field === field)?.message
}

const slugPrefix = computed(() => {
  try {
    return `${new URL(skillsUrl('/'), location.href).host}/`
  } catch {
    return '/'
  }
})
const viewUrl = computed(() => (current.value ? skillsUrl(`/${current.value.slug}`) : '#'))
const slugMoved = computed(() => isPublished.value && !!current.value && form.slug !== current.value.slug)

/** An edit saved under the same version number replaces that version's copy in History. */
const overwritesVersion = computed(() => !!current.value && dirty.value && form.version.trim() === current.value.version)

const tagSuggestions = computed(() => {
  const have = new Set(form.tags.map(slugify))
  const q = tagDraft.value.trim().toLowerCase()
  return props.tags.filter(t => !have.has(slugify(t)) && (!q || t.toLowerCase().includes(q))).slice(0, 8)
})

const stats = computed(() => skillStats(form.content))
const previewHtml = computed(() => (view.value === 'preview' ? renderMarkdown(splitTitle(form.content).rest).html : ''))
const fileText = computed(() =>
  buildSkillFile({
    slug: form.slug || 'skill-name',
    title: form.title || 'Untitled skill',
    description: form.description,
    version: form.version,
    author: form.author,
    category: categoryName.value || undefined,
    tags: form.tags,
    featured: form.featured,
    body: form.content,
  })
)

/* --------------------------------- Fields --------------------------------- */

const autoSlug = () => {
  if (!slugTouched.value) form.slug = slugify(form.title)
}

const addTags = (raw: string) => {
  if (raw.trim()) form.tags = cleanTags([...form.tags, ...raw.split(',')])
  tagDraft.value = ''
}

const onTagKey = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    addTags(tagDraft.value)
  } else if (e.key === 'Backspace' && !tagDraft.value && form.tags.length) {
    form.tags.pop()
  }
}

const bump = (part: 'patch' | 'minor' | 'major') => {
  form.version = bumpVersion(current.value?.version ?? form.version, part)
}

watch(() => form.categoryId, async (id) => {
  if (id !== NEW_CATEGORY) return
  await nextTick()
  newCategoryInput.value?.focus()
})

// Server issues describe the form as it was sent; drop them once it changes.
watch(form, () => { serverIssues.value = [] }, { deep: true })

const focusField = async (field: SkillField) => {
  if (field === 'content') view.value = 'write'
  await nextTick()
  const el = document.getElementById(field === 'category' ? 'skill-category' : `skill-${field}`)
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el?.focus({ preventScroll: true })
}

const showChecks = () => checksEl.value?.scrollIntoView({ block: 'start', behavior: 'smooth' })

/* ------------------------------ SKILL.md files ----------------------------- */

const titleFromSlug = (slug: string) => slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')

/** Fill the form from a SKILL.md file. The slug only changes for a skill that isn't saved yet. */
const applyFile = (text: string) => {
  const parsed = parseSkillFile(text)
  if (!parsed.body.trim() && !parsed.hasFrontmatter) {
    message.value = { ok: false, text: 'That file is empty.' }
    return false
  }
  const m = parsed.meta
  const title = parsed.title || form.title || (m.name ? titleFromSlug(m.name) : '')
  form.title = title
  if (!current.value && (m.name || title)) {
    form.slug = slugify(m.name || title)
    slugTouched.value = true
  }
  if (m.description) form.description = m.description
  if (m.version && /^\d+\.\d+\.\d+/.test(m.version)) form.version = m.version
  if (m.author) form.author = m.author
  if (m.tags) form.tags = m.tags
  if (m.featured) form.featured = true
  if (m.category) {
    const match = categoryOptions.value.find(c => c.slug === slugify(m.category!))
    if (match) form.categoryId = match.id
    else {
      form.categoryId = NEW_CATEGORY
      newCategory.value = m.category
    }
  }
  const { title: h1, rest } = splitTitle(parsed.body)
  form.content = (h1 && h1.toLowerCase() === title.toLowerCase() ? rest : parsed.body).trim() + '\n'
  view.value = 'write'
  return true
}

const onFilePicked = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (form.content.trim() && !confirm(`Replace the form with "${file.name}"?`)) return
  if (applyFile(await file.text())) message.value = { ok: true, text: `Read "${file.name}" into the form. Check the fields, then save.` }
}

const useTemplate = () => {
  if (form.content.trim() && form.content.trim() !== templateBody().trim() && !confirm('Replace the instructions with the template?')) return
  form.content = templateBody()
  view.value = 'write'
}

const downloadFile = () => {
  const url = URL.createObjectURL(new Blob([fileText.value], { type: 'text/markdown;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'SKILL.md' })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const copyFile = async () => {
  try {
    await navigator.clipboard.writeText(fileText.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch { /* clipboard blocked: the text is selectable */ }
}

/* --------------------------------- Images --------------------------------- */

/** Upload, then put ![alt](url) on its own paragraph at the cursor. */
const uploadIntoContent = async (file?: File | null) => {
  if (!file || !file.type.startsWith('image/')) return
  uploading.value = true
  const pos = contentArea.value?.selectionStart ?? form.content.length
  try {
    const url = await uploadImage(file, 'skills/content')
    const alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'image'
    const before = form.content.slice(0, pos).replace(/\s*$/, '')
    const after = form.content.slice(pos).replace(/^\s*/, '')
    form.content = [before, `![${alt}](${url})`, after].filter(Boolean).join('\n\n')
  } catch (e: any) {
    message.value = { ok: false, text: e.message }
  } finally {
    uploading.value = false
  }
}

const onImagePicked = (e: Event) => {
  const input = e.target as HTMLInputElement
  uploadIntoContent(input.files?.[0])
  input.value = ''
}

const onDrop = (e: DragEvent) => {
  const file = [...(e.dataTransfer?.files ?? [])].find(f => f.type.startsWith('image/'))
  if (!file) return
  e.preventDefault()
  uploadIntoContent(file)
}

const onPaste = (e: ClipboardEvent) => {
  const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'))
  if (file) {
    e.preventDefault()
    uploadIntoContent(file)
    return
  }
  // A whole SKILL.md pasted over an empty (or fully selected) body: read its frontmatter into the fields.
  const text = e.clipboardData?.getData('text/plain') ?? ''
  const area = contentArea.value
  const replacesAll = !form.content.trim() || (area && area.selectionStart === 0 && area.selectionEnd === form.content.length)
  if (replacesAll && /^﻿?---[ \t]*\r?\n/.test(text) && parseSkillFile(text).hasFrontmatter) {
    e.preventDefault()
    if (applyFile(text)) message.value = { ok: true, text: 'Read the pasted SKILL.md into the form. Check the fields, then save.' }
  }
}

/* --------------------------------- Saving --------------------------------- */

const resolveCategory = async (): Promise<string | null> => {
  if (form.categoryId !== NEW_CATEGORY) return form.categoryId
  const name = newCategory.value.trim()
  if (!name) return null
  const existing = categoryOptions.value.find(c => c.slug === slugify(name))
  const id = existing?.id ?? await (async () => {
    const last = categoryOptions.value.reduce((n, c) => Math.max(n, c.sortOrder), 0)
    const created = await saveCategory({ name, description: '', sortOrder: last + 10 })
    createdCategories.value.push(created)
    emit('categories-changed')
    return created.id
  })()
  // Keep the "unsaved" state honest: choosing a category we now have is the same edit.
  form.categoryId = id
  newCategory.value = ''
  return id
}

const save = async (publish: boolean) => {
  if (saving.value) return
  addTags(tagDraft.value)
  form.slug = slugify(form.slug)
  attempted.value = publish ? 'publish' : 'save'
  message.value = null
  serverIssues.value = []

  const strict = publish || isPublished.value
  const blockers = [...check.value.errors, ...(strict ? check.value.publishErrors : [])]
  if (blockers.length) {
    const n = blockers.length
    message.value = { ok: false, text: `Fix ${n === 1 ? 'one thing' : `${n} things`} before ${strict ? 'publishing' : 'saving'}: ${blockers[0]!.message}` }
    focusField(blockers[0]!.field)
    return
  }

  saving.value = true
  const wasPublished = isPublished.value
  try {
    const categoryId = await resolveCategory()
    const input: SkillInput = {
      ...form,
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim(),
      version: form.version.trim(),
      author: form.author.trim() || 'Nheb Panha',
      changeNotes: form.changeNotes.trim(),
      categoryId,
      coverImage: form.coverImage || null,
      publish: publish || undefined,
    }
    const saved = current.value ? await update(current.value.id, input) : await create(input)
    current.value = saved
    // Saved means it has an address now: the slug stops following the title.
    slugTouched.value = true
    Object.assign(form, formFrom(saved))
    baseline.value = fingerprint()
    attempted.value = null
    emit('saved', saved)
    message.value = {
      ok: true,
      text: saved.status === 'published' && !wasPublished
        ? `Published v${saved.version}.`
        : `Saved v${saved.version}${saved.status === 'published' ? '. Live within a minute.' : ' as a draft.'}`,
    }
  } catch (e: any) {
    if (e instanceof SkillApiError && e.issues.length) serverIssues.value = e.issues
    message.value = { ok: false, text: e.message || 'Could not save.' }
  } finally {
    saving.value = false
  }
}

/* ---------------------------- Opening & closing ---------------------------- */

const close = () => {
  if (dirty.value && !confirm('Discard your unsaved changes?')) return
  emit('close')
}

const onKey = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    save(false)
  } else if (e.key === 'Escape' && !e.defaultPrevented) {
    close()
  }
}

const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (!dirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(() => {
  if (props.restore && current.value) {
    applyFile(props.restore.content)
    form.version = bumpVersion(current.value.version, 'patch')
    form.changeNotes = `Restored from v${props.restore.version}.`
    message.value = { ok: true, text: `Loaded v${props.restore.version}. Save to make it v${form.version}.` }
  }
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  window.addEventListener('beforeunload', onBeforeUnload)
  if (!current.value) document.getElementById('skill-title')?.focus()
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeunload', onBeforeUnload)
})
</script>

