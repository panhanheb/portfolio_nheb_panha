<template>
  <AdminModal :open="!!skill" :title="skill ? `History · ${skill.title}` : 'History'" wide @close="$emit('close')">
    <div v-if="loading" class="py-10 text-center text-sm text-on-surface-variant">Loading…</div>
    <p v-else-if="error" class="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{{ error }}</p>
    <div v-else-if="!versions.length" class="py-10 text-center text-sm text-on-surface-variant">
      No saved versions yet. Each save keeps a copy of the SKILL.md for its version number.
    </div>

    <div v-else class="grid gap-5 md:grid-cols-[15rem_1fr]">
      <!-- Version list -->
      <ol class="grid content-start gap-1.5 md:max-h-[65vh] md:overflow-y-auto md:pr-1">
        <li v-for="v in versions" :key="v.id">
          <button
            class="w-full rounded-lg border px-3 py-2.5 text-left transition-colors"
            :class="selected?.id === v.id ? 'border-primary bg-primary/5' : 'border-line hover:bg-surface'"
            :aria-current="selected?.id === v.id ? 'true' : undefined"
            @click="selectedId = v.id"
          >
            <span class="flex items-center gap-2">
              <span class="font-mono text-sm font-semibold text-on-surface">v{{ v.version }}</span>
              <span v-if="v.version === skill?.version" class="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Current</span>
            </span>
            <span class="mt-0.5 block text-xs text-on-surface-variant">{{ formatDate(v.createdAt) }}</span>
            <span v-if="v.changeNotes" class="mt-1 line-clamp-2 block text-xs text-on-surface">{{ v.changeNotes }}</span>
          </button>
        </li>
      </ol>

      <!-- Selected version -->
      <div v-if="selected" class="min-w-0">
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <p class="mr-auto text-sm text-on-surface-variant">
            {{ shown.path }} as saved for <span class="font-mono text-on-surface">v{{ selected.version }}</span>
          </p>
          <button class="btn-secondary !px-3 !py-1.5 !text-xs" @click="copy">
            <span class="material-symbols-outlined text-[16px]">{{ copied ? 'check' : 'content_copy' }}</span>{{ copied ? 'Copied' : 'Copy' }}
          </button>
          <button class="btn-secondary !px-3 !py-1.5 !text-xs" @click="download">
            <span class="material-symbols-outlined text-[16px]">download</span>Download
          </button>
          <button class="btn-primary !px-3 !py-1.5 !text-xs" @click="$emit('restore', selected)">
            <span class="material-symbols-outlined text-[16px]">history</span>Restore into editor
          </button>
        </div>
        <!-- The version's files: SKILL.md and the extra files saved with it -->
        <div v-if="selected.files.length" class="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Files in this version">
          <button
            v-for="f in [{ path: 'SKILL.md', content: selected.content }, ...selected.files]"
            :key="f.path"
            role="tab"
            class="rounded-md border px-2 py-1 font-mono text-xs transition-colors"
            :class="shown.path === f.path ? 'border-primary bg-primary/5 text-on-surface' : 'border-line text-on-surface-variant hover:text-on-surface'"
            :aria-selected="shown.path === f.path"
            @click="shownPath = f.path"
          >
            {{ f.path }}
          </button>
        </div>
        <pre class="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-4 font-mono text-[12.5px] leading-relaxed text-on-surface">{{ shown.content }}</pre>
        <p class="mt-2 text-xs text-on-surface-variant">
          Restoring opens the editor with this version{{ selected.files.length ? ` and its ${selected.files.length} ${selected.files.length === 1 ? 'file' : 'files'}` : '' }}. Nothing changes until you save there.
        </p>
      </div>
    </div>
  </AdminModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AdminSkill, AdminSkillVersion } from '#shared/skills'
import { useSkillAdmin } from '~/composables/useSkillAdmin'

const props = defineProps<{ skill: AdminSkill | null }>()
defineEmits<{ close: []; restore: [version: AdminSkillVersion] }>()
const { versions: fetchVersions } = useSkillAdmin()

const versions = ref<AdminSkillVersion[]>([])
const selectedId = ref<string | null>(null)
const loading = ref(false)
const error = ref('')
const copied = ref(false)

const selected = computed(() => versions.value.find(v => v.id === selectedId.value) ?? null)

/** The file shown for the selected version: SKILL.md, or one of the extra files saved with it. */
const shownPath = ref('SKILL.md')
const shown = computed(() => {
  const v = selected.value
  const extra = v?.files.find(f => f.path === shownPath.value)
  return extra ?? { path: 'SKILL.md', content: v?.content ?? '' }
})
watch(selectedId, () => { shownPath.value = 'SKILL.md' })

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

watch(() => props.skill?.id, async (id) => {
  versions.value = []
  selectedId.value = null
  error.value = ''
  if (!id) return
  loading.value = true
  try {
    versions.value = await fetchVersions(id)
    selectedId.value = versions.value[0]?.id ?? null
  } catch (e: any) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}, { immediate: true })

const copy = async () => {
  if (!selected.value) return
  try {
    await navigator.clipboard.writeText(shown.value.content)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch { /* clipboard blocked: the text is selectable */ }
}

const download = () => {
  if (!selected.value || !props.skill) return
  const url = URL.createObjectURL(new Blob([shown.value.content], { type: 'text/plain;charset=utf-8' }))
  const name = shown.value.path === 'SKILL.md' ? `${props.skill.slug}-v${selected.value.version}.md` : shown.value.path.split('/').pop()!
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>
