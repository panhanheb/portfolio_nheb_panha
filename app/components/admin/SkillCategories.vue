<template>
  <AdminModal :open="open" title="Skill categories" @close="$emit('close')">
    <p class="-mt-3 mb-5 text-sm text-on-surface-variant">
      Group skills on the Categories page. Lower numbers come first.
    </p>

    <p v-if="error" class="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{{ error }}</p>

    <ul class="grid gap-2">
      <li v-for="c in sorted" :key="c.id" class="rounded-xl border border-line p-3">
        <form v-if="editing?.id === c.id" class="grid gap-3 sm:grid-cols-[1fr_6rem]" @submit.prevent="submit">
          <label>
            <span class="label">Name *</span>
            <input v-model="editing.name" required maxlength="60" class="input" />
          </label>
          <label>
            <span class="label">Order</span>
            <input v-model.number="editing.sortOrder" type="number" class="input" />
          </label>
          <label class="sm:col-span-2">
            <span class="label">Description</span>
            <input v-model="editing.description" maxlength="500" class="input" placeholder="Shown under the name on the Categories page" />
          </label>
          <div class="flex justify-end gap-2 sm:col-span-2">
            <button type="button" class="btn-secondary !px-3 !py-2" @click="editing = null">Cancel</button>
            <button type="submit" class="btn-primary !px-3 !py-2" :disabled="busy">{{ busy ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>

        <div v-else class="flex items-center gap-3">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-xs tabular-nums text-on-surface-variant" title="Order">{{ c.sortOrder }}</span>
          <div class="min-w-0 flex-1">
            <p class="font-medium text-on-surface">
              {{ c.name }}
              <span class="ml-1 font-mono text-xs font-normal text-on-surface-variant">/{{ c.slug }}</span>
            </p>
            <p class="truncate text-xs text-on-surface-variant">
              {{ c.skills === 1 ? '1 skill' : `${c.skills} skills` }}<template v-if="c.description"> · {{ c.description }}</template>
            </p>
          </div>
          <button class="btn-secondary !px-2.5 !py-1.5" :aria-label="`Edit ${c.name}`" @click="startEdit(c)">
            <span class="material-symbols-outlined text-[18px]">edit</span>
          </button>
          <button class="btn-secondary !px-2.5 !py-1.5 hover:!border-rose-400 hover:!text-rose-600" :aria-label="`Delete ${c.name}`" @click="removeCategory(c)">
            <span class="material-symbols-outlined text-[18px]">delete</span>
          </button>
        </div>
      </li>
      <li v-if="!sorted.length" class="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-on-surface-variant">
        No categories yet.
      </li>
    </ul>

    <!-- New category -->
    <form v-if="editing && !editing.id" class="mt-4 grid gap-3 rounded-xl border border-primary/40 p-3 sm:grid-cols-[1fr_6rem]" @submit.prevent="submit">
      <label>
        <span class="label">Name *</span>
        <input ref="newName" v-model="editing.name" required maxlength="60" class="input" placeholder="Frontend" />
      </label>
      <label>
        <span class="label">Order</span>
        <input v-model.number="editing.sortOrder" type="number" class="input" />
      </label>
      <label class="sm:col-span-2">
        <span class="label">Description</span>
        <input v-model="editing.description" maxlength="500" class="input" placeholder="Shown under the name on the Categories page" />
      </label>
      <div class="flex justify-end gap-2 sm:col-span-2">
        <button type="button" class="btn-secondary !px-3 !py-2" @click="editing = null">Cancel</button>
        <button type="submit" class="btn-primary !px-3 !py-2" :disabled="busy">{{ busy ? 'Adding…' : 'Add category' }}</button>
      </div>
    </form>
    <button v-else class="btn-secondary mt-4 w-full justify-center" @click="startNew">
      <span class="material-symbols-outlined text-[18px]">add</span>New category
    </button>
  </AdminModal>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { AdminSkillCategory } from '#shared/skills'
import { useSkillAdmin } from '~/composables/useSkillAdmin'

const props = defineProps<{ open: boolean; categories: AdminSkillCategory[] }>()
const emit = defineEmits<{ close: []; changed: [] }>()
const { saveCategory, deleteCategory } = useSkillAdmin()

interface Draft { id?: string; name: string; description: string; sortOrder: number }

const editing = ref<Draft | null>(null)
const busy = ref(false)
const error = ref('')
const newName = ref<HTMLInputElement | null>(null)

const sorted = computed(() => [...props.categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)))

watch(() => props.open, (open) => {
  if (!open) return
  editing.value = null
  error.value = ''
})

const startEdit = (c: AdminSkillCategory) => {
  error.value = ''
  editing.value = { id: c.id, name: c.name, description: c.description, sortOrder: c.sortOrder }
}

const startNew = async () => {
  error.value = ''
  const last = sorted.value.at(-1)?.sortOrder ?? 0
  editing.value = { name: '', description: '', sortOrder: last + 10 }
  await nextTick()
  newName.value?.focus()
}

const submit = async () => {
  if (!editing.value) return
  busy.value = true
  error.value = ''
  try {
    await saveCategory({ ...editing.value, sortOrder: Number(editing.value.sortOrder) || 0 })
    editing.value = null
    emit('changed')
  } catch (e: any) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}

const removeCategory = async (c: AdminSkillCategory) => {
  const note = c.skills
    ? ` Its ${c.skills === 1 ? 'skill' : `${c.skills} skills`} will have no category (published ones show under "General").`
    : ''
  if (!confirm(`Delete the "${c.name}" category?${note}`)) return
  error.value = ''
  try {
    await deleteCategory(c.id)
    emit('changed')
  } catch (e: any) {
    error.value = e.message
  }
}
</script>
