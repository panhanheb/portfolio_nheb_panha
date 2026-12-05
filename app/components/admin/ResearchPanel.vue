<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold text-on-surface">Research & publications</h2>
        <p class="text-sm text-on-surface-variant">Shown in the "Research and Publications" section. Top of the list shows first.</p>
      </div>
      <button class="btn-primary" @click="openEditor()">
        <span class="material-symbols-outlined text-[18px]">add</span>
        New research
      </button>
    </div>

    <p v-if="notice" class="mt-4 rounded-lg border px-4 py-2.5 text-sm" :class="noticeClass">{{ notice.text }}</p>

    <div v-if="loading" class="mt-6 text-sm text-on-surface-variant">Loading…</div>
    <div v-else-if="!rows.length" class="card mt-6 px-6 py-12 text-center text-sm text-on-surface-variant">
      <span class="material-symbols-outlined text-4xl opacity-50">science</span>
      <p class="mt-2">No research yet. Click "New research" to add a paper, thesis or study.</p>
      <p class="mt-1 text-xs">The section appears on your website once there's at least one visible entry.</p>
    </div>

    <ol v-else class="mt-6 grid gap-3">
      <li v-for="(r, i) in rows" :key="r.id" class="card flex flex-wrap items-center gap-4 p-4">
        <div class="flex flex-col">
          <button class="order-btn" :disabled="i === 0 || reordering" aria-label="Move up" @click="move(i, -1)">
            <span class="material-symbols-outlined text-[18px]">keyboard_arrow_up</span>
          </button>
          <button class="order-btn" :disabled="i === rows.length - 1 || reordering" aria-label="Move down" @click="move(i, 1)">
            <span class="material-symbols-outlined text-[18px]">keyboard_arrow_down</span>
          </button>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="chip">{{ r.category }}</span>
            <span v-if="r.status" class="chip">{{ r.status }}</span>
            <span v-if="r.featured === false" class="chip !text-amber-600 dark:!text-amber-400">Hidden</span>
            <span v-if="r.title_km" class="chip font-khmer">ខ្មែរ</span>
          </div>
          <h3 class="mt-1.5 font-semibold text-on-surface">{{ r.title }}</h3>
          <p class="text-sm text-on-surface-variant">{{ [r.authors, r.venue, r.year].filter(Boolean).join(' · ') }}</p>
        </div>
        <div class="flex gap-2">
          <button class="btn-secondary !px-3 !py-2" @click="openEditor(r)">
            <span class="material-symbols-outlined text-[18px]">edit</span>Edit
          </button>
          <button class="btn-secondary !px-3 !py-2 hover:!border-rose-400 hover:!text-rose-600" aria-label="Delete" @click="removeRow(r)">
            <span class="material-symbols-outlined text-[18px]">delete</span>
          </button>
        </div>
      </li>
    </ol>

    <!-- Editor -->
    <AdminModal :open="!!form" :title="form?.id ? 'Edit research' : 'New research'" @close="form = null">
      <form v-if="form" class="grid gap-4 sm:grid-cols-2" @submit.prevent="submit">
        <label class="sm:col-span-2"><span class="label">Title *</span><input v-model.trim="form.title" required class="input" /></label>
        <label>
          <span class="label">Category *</span>
          <input v-model.trim="form.category" required class="input" list="research-categories" placeholder="Machine Learning" />
          <datalist id="research-categories">
            <option v-for="c in categories" :key="c" :value="c" />
          </datalist>
        </label>
        <label>
          <span class="label">Status</span>
          <select v-model="form.status" class="input">
            <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
          </select>
        </label>
        <label class="sm:col-span-2"><span class="label">Summary <span class="font-normal text-on-surface-variant">(optional, 1–3 sentences)</span></span><textarea v-model.trim="form.summary" rows="3" class="input"></textarea></label>
        <label><span class="label">Authors</span><input v-model.trim="form.authors" class="input" placeholder="N. Panha, S. Dara et al." /></label>
        <label><span class="label">Journal / conference / university</span><input v-model.trim="form.venue" class="input" placeholder="RUPP Graduate School of Science" /></label>
        <label><span class="label">Year</span><input v-model.trim="form.year" class="input" placeholder="2025" /></label>
        <label><span class="label">Link <span class="font-normal text-on-surface-variant">(paper, DOI or PDF)</span></span><input v-model.trim="form.link" type="url" class="input" placeholder="https://doi.org/…" /></label>

        <div class="sm:col-span-2">
          <span class="label">Cover image <span class="font-normal text-on-surface-variant">(optional)</span></span>
          <AdminImageUpload v-model="form.cover_image" folder="research" />
        </div>

        <!-- Khmer -->
        <details class="rounded-xl border border-line p-4 sm:col-span-2" :open="!!(form.title_km || form.summary_km)">
          <summary class="cursor-pointer text-sm font-medium text-on-surface">
            <span class="font-khmer">ខ្មែរ</span> Khmer translation <span class="font-normal text-on-surface-variant">(optional, shown when visitors choose ខ្មែរ)</span>
          </summary>
          <div class="mt-4 grid gap-4">
            <label><span class="label">Title (Khmer)</span><input v-model.trim="form.title_km" class="input font-khmer" /></label>
            <label><span class="label">Summary (Khmer)</span><textarea v-model.trim="form.summary_km" rows="3" class="input font-khmer"></textarea></label>
          </div>
        </details>

        <label class="flex items-center gap-2 sm:col-span-2">
          <input v-model="form.featured" type="checkbox" class="h-4 w-4 rounded border-line accent-primary" />
          <span class="text-sm text-on-surface">Show on the website</span>
        </label>

        <p v-if="formError" class="text-sm text-rose-600 dark:text-rose-400 sm:col-span-2">{{ formError }}</p>

        <div class="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
          <button type="button" class="btn-secondary" @click="form = null">Cancel</button>
          <button type="submit" class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save research' }}</button>
        </div>
      </form>
    </AdminModal>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAdmin } from '~/composables/useAdmin'

interface ResearchRow {
  id?: string
  title: string
  title_km: string
  summary: string
  summary_km: string
  category: string
  authors: string
  venue: string
  year: string
  status: string
  link: string
  cover_image: string
  featured: boolean
  sort_order: number
}

const emit = defineEmits<{ changed: [] }>()
const { list, save, update, remove } = useAdmin()

const statuses = ['Published', 'Under review', 'In progress', 'Thesis']
const rows = ref<ResearchRow[]>([])
const loading = ref(true)
const reordering = ref(false)
const form = ref<ResearchRow | null>(null)
const saving = ref(false)
const formError = ref('')
const notice = ref<{ ok: boolean; text: string } | null>(null)

const categories = computed(() => [...new Set(rows.value.map(r => r.category).filter(Boolean))])
const noticeClass = computed(() => notice.value?.ok
  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300')

const flash = (ok: boolean, text: string) => {
  notice.value = { ok, text }
  setTimeout(() => { if (notice.value?.text === text) notice.value = null }, 4000)
}

const load = async () => {
  loading.value = true
  try {
    const data = await list<any>('research', 'sort_order')
    rows.value = data
      .map(r => ({
        ...r,
        title_km: r.title_km || '',
        summary: r.summary || '',
        summary_km: r.summary_km || '',
        authors: r.authors || '',
        venue: r.venue || '',
        year: r.year || '',
        status: r.status || 'Published',
        link: r.link || '',
        cover_image: r.cover_image || '',
        featured: r.featured ?? true
      }))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  } catch (e: any) {
    flash(false, /research/.test(e.message)
      ? 'The research table is missing. Run the latest supabase_schema.sql in Supabase.'
      : e.message)
  } finally {
    loading.value = false
  }
}

const blank = (): ResearchRow => ({
  title: '', title_km: '', summary: '', summary_km: '', category: '', authors: '', venue: '',
  year: String(new Date().getFullYear()), status: 'Published', link: '', cover_image: '', featured: true, sort_order: 0
})

const openEditor = (row?: ResearchRow) => {
  formError.value = ''
  form.value = row ? JSON.parse(JSON.stringify(row)) : blank()
}

const submit = async () => {
  if (!form.value) return
  saving.value = true
  formError.value = ''
  const f = form.value
  try {
    await save('research', {
      id: f.id,
      title: f.title,
      title_km: f.title_km || null,
      summary: f.summary,
      summary_km: f.summary_km || null,
      category: f.category,
      authors: f.authors,
      venue: f.venue,
      year: f.year,
      status: f.status,
      link: f.link || null,
      cover_image: f.cover_image || null,
      featured: f.featured,
      // New entries go to the top.
      sort_order: f.id ? f.sort_order : Math.min(0, ...rows.value.map(r => r.sort_order ?? 0)) - 1
    })
    form.value = null
    flash(true, `Saved "${f.title}".`)
    await load()
    emit('changed')
  } catch (e: any) {
    formError.value = e.message
  } finally {
    saving.value = false
  }
}

const move = async (i: number, dir: -1 | 1) => {
  const j = i + dir
  if (j < 0 || j >= rows.value.length) return
  const next = [...rows.value]
  const [item] = next.splice(i, 1)
  next.splice(j, 0, item!)
  rows.value = next
  reordering.value = true
  try {
    await Promise.all(next.map((r, idx) => (r.sort_order !== idx + 1 && r.id ? update('research', r.id, { sort_order: idx + 1 }) : null)))
    next.forEach((r, idx) => { r.sort_order = idx + 1 })
  } catch (e: any) {
    flash(false, e.message)
    await load()
  } finally {
    reordering.value = false
  }
}

const removeRow = async (r: ResearchRow) => {
  if (!r.id || !confirm(`Delete "${r.title}"?`)) return
  try {
    await remove('research', r.id)
    flash(true, `Deleted "${r.title}".`)
    await load()
    emit('changed')
  } catch (e: any) {
    flash(false, e.message)
  }
}

onMounted(load)
</script>

<style scoped>
.order-btn {
  display: flex;
  height: 1.6rem;
  width: 1.6rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  color: rgb(var(--muted-rgb));
}
.order-btn:hover:not(:disabled) {
  background: rgb(var(--border-rgb) / 0.6);
  color: rgb(var(--text-rgb));
}
.order-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
</style>
