<template>
  <div>
    <SkillsPageHeader eyebrow="Developer dashboard" title="Installed skills" lead="What panha-skills reported from your computer, and which skills have a newer version." />

    <section class="pb-20 md:pb-28">
      <div class="container-page">
        <RegistryDashboardNav />

        <!-- Import from `npx panha-skills dashboard` -->
        <div v-if="pending" class="mt-8 rounded-2xl border border-primary/30 bg-primary/5 p-5" role="region" aria-labelledby="import-title">
          <h2 id="import-title" class="font-semibold text-on-surface">Import {{ pendingSkills }} installed {{ pendingSkills === 1 ? 'skill' : 'skills' }}?</h2>
          <p class="mt-1 text-sm text-on-surface-variant">
            From the link printed by <code class="font-mono">npx panha-skills dashboard</code>:
            {{ pending.map(p => p.slug).filter((s, i, a) => a.indexOf(s) === i).slice(0, 6).join(', ') }}{{ pendingSkills > 6 ? ', …' : '' }}.
            This replaces the list for the scopes it covers{{ user ? ' and saves it to your account' : ' in this browser' }}.
          </p>
          <div class="mt-4 flex gap-2">
            <button type="button" class="btn-primary" @click="confirmImport">Import</button>
            <button type="button" class="btn-secondary" @click="dismissImport">Dismiss</button>
          </div>
        </div>
        <p v-else-if="importError" class="mt-8 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-700 dark:text-red-300" role="alert">{{ importError }}</p>
        <p v-if="imported" class="mt-8 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-700 dark:text-emerald-300" role="status">
          Imported. The list below is up to date with your computer.
        </p>

        <!-- List -->
        <div v-if="!ready" class="mt-8 grid gap-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="h-16 animate-pulse rounded-xl bg-surface"></div>
        </div>
        <div v-else-if="groups.length" class="mt-8">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-on-surface-variant">
              {{ groups.length }} {{ groups.length === 1 ? 'skill' : 'skills' }}<template v-if="updateCount"> · <strong class="text-amber-700 dark:text-amber-300">{{ updateCount }} with updates</strong></template>
            </p>
            <div class="flex flex-wrap gap-2">
              <RegistryCommandLine v-if="updateCount" command="npx panha-skills update" class="!py-1.5" />
              <button type="button" class="btn-secondary !px-3 !py-1.5 text-xs" @click="clearAll">Clear the list</button>
            </div>
          </div>

          <ul class="mt-4 grid gap-3">
            <li v-for="g in groups" :key="g.slug" class="card p-4 sm:p-5">
              <div class="flex flex-wrap items-start gap-x-4 gap-y-2">
                <div class="min-w-0 flex-1">
                  <NuxtLink v-if="g.skill" :to="`/${g.slug}`" class="font-semibold text-on-surface hover:text-primary">{{ g.skill.title }}</NuxtLink>
                  <span v-else class="font-semibold text-on-surface">{{ g.slug }}</span>
                  <p class="mt-0.5 font-mono text-xs text-on-surface-variant">{{ g.slug }}</p>
                </div>
                <span
                  class="rounded-full px-2.5 py-1 text-xs font-medium"
                  :class="{
                    'bg-amber-500/10 text-amber-700 dark:text-amber-300': g.status === 'update',
                    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300': g.status === 'current',
                    'bg-surface text-on-surface-variant ring-1 ring-line': g.status === 'unknown' || g.status === 'external',
                  }"
                >
                  {{ STATUS_TEXT[g.status] }}<template v-if="g.status === 'update'"> v{{ g.skill!.version }}</template>
                </span>
              </div>

              <ul class="mt-3 flex flex-wrap gap-2" aria-label="Installed for">
                <li v-for="i in g.rows" :key="`${i.agent}-${i.scope}`" class="group/row inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface py-1 pl-2.5 pr-1 text-xs">
                  <span class="font-medium text-on-surface">{{ agentName(i.agent) }}</span>
                  <span class="text-on-surface-variant">{{ i.scope === 'global' ? 'global' : 'project' }}</span>
                  <span v-if="i.version" class="font-mono text-on-surface-variant">v{{ i.version }}</span>
                  <button
                    type="button"
                    class="flex h-5 w-5 items-center justify-center rounded text-on-surface-variant hover:bg-background hover:text-red-600"
                    :aria-label="`Remove ${g.slug} for ${agentName(i.agent)} (${i.scope}) from this list`"
                    @click="remove(i)"
                  >
                    <span class="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
                  </button>
                </li>
              </ul>

              <div v-if="g.status === 'update'" class="mt-3">
                <RegistryCommandLine :command="`npx panha-skills update ${g.slug}${g.rows.every(r => r.scope === 'global') ? ' --global' : ''}`" />
              </div>
            </li>
          </ul>
          <p class="mt-6 text-xs text-on-surface-variant">
            Removing a row only changes this list. To uninstall, run <code class="font-mono">npx panha-skills remove &lt;name&gt;</code>.
          </p>
        </div>

        <!-- Empty -->
        <div v-else class="card mt-8 px-6 py-12 text-center">
          <span class="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">terminal</span>
          <h2 class="mt-3 font-semibold text-on-surface">Nothing here yet</h2>
          <p class="mx-auto mt-1 max-w-md text-sm text-on-surface-variant">
            The site can't see your computer. Run this in your project and open the link it prints:
          </p>
          <div class="mx-auto mt-5 max-w-sm text-left">
            <RegistryCommandLine command="npx panha-skills dashboard" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { findAgent } from '#shared/agents'
import { decodeInstalledLink } from '#shared/installedLink'
import { isNewer } from '#shared/semver'
import { SKILLS_SEO, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { rowsFromLink, useInstalledSkills, type InstalledSkill } from '~/composables/useInstalledSkills'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

definePageMeta({ layout: 'skills' })
useHead({ title: `Installed skills · ${SKILLS_SEO.suffix}`, meta: [{ name: 'robots', content: 'noindex' }] })

type GroupStatus = 'update' | 'current' | 'unknown' | 'external'
const STATUS_TEXT: Record<GroupStatus, string> = {
  update: 'Update available:',
  current: 'Up to date',
  unknown: 'Version unknown',
  external: 'Not in the registry',
}

const { user } = useSkillsAuth()
const { skills, load } = useAgentSkills()
const { items, ready, init, importRows, remove, clear } = useInstalledSkills()

const agentName = (id: string) => findAgent(id)?.name ?? (id === 'other' ? 'Other' : id)

const groups = computed(() => {
  const bySlug = new Map<string, InstalledSkill[]>()
  for (const i of items.value) bySlug.set(i.slug, [...(bySlug.get(i.slug) ?? []), i])
  const registry = new Map((skills.value ?? []).map(s => [s.slug, s]))
  return [...bySlug].map(([slug, rows]) => {
    const skill: SkillSummary | undefined = registry.get(slug)
    const versions = rows.map(r => r.version).filter((v): v is string => !!v)
    const status: GroupStatus = !skill ? 'external'
      : !versions.length ? 'unknown'
        : versions.some(v => isNewer(skill.version, v)) ? 'update' : 'current'
    return { slug, skill, rows, status }
  }).sort((a, b) => Number(b.status === 'update') - Number(a.status === 'update') || a.slug.localeCompare(b.slug))
})
const updateCount = computed(() => groups.value.filter(g => g.status === 'update').length)

/* ------------------------- Import from the CLI link ------------------------- */

const pending = ref<InstalledSkill[] | null>(null)
const pendingSkills = computed(() => new Set(pending.value?.map(p => p.slug)).size)
const importError = ref('')
const imported = ref(false)

const clearHash = () => history.replaceState(history.state, '', window.location.pathname + window.location.search)

const readImport = () => {
  const m = window.location.hash.match(/^#import=([A-Za-z0-9_-]+)$/)
  if (!m) return
  const list = decodeInstalledLink(m[1]!)
  if (!list) {
    importError.value = 'That link is not a valid list of installed skills. Run `npx panha-skills dashboard` again.'
    clearHash()
    return
  }
  pending.value = rowsFromLink(list)
}

const confirmImport = async () => {
  if (!pending.value) return
  await importRows(pending.value)
  pending.value = null
  imported.value = true
  clearHash()
}

const dismissImport = () => {
  pending.value = null
  clearHash()
}

const clearAll = () => {
  if (confirm('Clear the list of installed skills? Nothing is uninstalled from your computer.')) clear()
}

onMounted(() => {
  load()
  init()
  readImport()
})
</script>
