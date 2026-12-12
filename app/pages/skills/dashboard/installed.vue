<template>
  <div>
    <SkillsPageHeader eyebrow="Developer dashboard" title="Installed skills" lead="What panha-skills reported from your computer, and which skills have a newer version.">
      <RegistryReadout :items="readouts" />
    </SkillsPageHeader>

    <section class="relative pb-20 pt-8 md:pb-28 md:pt-10">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <div class="container-page">
        <RegistryDashboardNav />

        <!-- Import from `npx panha-skills dashboard` -->
        <div v-if="pending" class="bracketed mt-6 border border-line bg-card" role="region" aria-labelledby="import-title">
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <span class="docs-label">// import from the cli</span>
            <span class="docs-label flex items-center gap-1.5"><span class="h-2 w-2 bg-amber-500" aria-hidden="true"></span>pending</span>
          </div>
          <div class="p-4 sm:p-5">
            <h2 id="import-title" class="font-semibold text-on-surface">Import {{ pendingSkills }} installed {{ pendingSkills === 1 ? 'skill' : 'skills' }}?</h2>
            <p class="mt-1 text-sm leading-relaxed text-on-surface-variant">
              From the link printed by <code class="inline-code">npx panha-skills dashboard</code>:
              <span class="font-mono text-[12px] text-on-surface">{{ pending.map(p => p.slug).filter((s, i, a) => a.indexOf(s) === i).slice(0, 6).join(', ') }}{{ pendingSkills > 6 ? ', …' : '' }}</span>.
              This replaces the list for the scopes it covers{{ user ? ' and saves it to your account' : ' in this browser' }}.
            </p>
            <div class="mt-4 flex gap-2">
              <button type="button" class="btn-primary rounded-none" @click="confirmImport">Import</button>
              <button type="button" class="btn-secondary rounded-none" @click="dismissImport">Dismiss</button>
            </div>
          </div>
        </div>
        <p v-else-if="importError" class="mt-6 border border-red-500/30 bg-red-500/5 px-4 py-3 font-mono text-[12px] leading-relaxed text-red-700 dark:text-red-300" role="alert">
          <span aria-hidden="true">× </span>{{ importError }}
        </p>
        <p v-if="imported" class="mt-6 flex items-center gap-2.5 border border-line bg-card px-4 py-3 text-sm text-on-surface" role="status">
          <span class="sk-status shrink-0" aria-hidden="true"></span>
          Imported. The list below is up to date with your computer.
        </p>

        <!-- List -->
        <div v-if="!ready" class="bracketed mt-6 border border-line bg-card" aria-hidden="true">
          <div class="h-10 border-b border-line"></div>
          <div v-for="n in 3" :key="n" class="h-20 animate-pulse border-b border-line bg-fill/40 last:border-b-0"></div>
        </div>
        <section v-else-if="groups.length" class="bracketed mt-6 border border-line bg-card" aria-labelledby="list-title">
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-line px-4 py-2.5">
            <h2 id="list-title" class="docs-label">
              <span aria-hidden="true">// </span>{{ groups.length }} {{ groups.length === 1 ? 'skill' : 'skills' }}<template v-if="updateCount"> · <span class="text-amber-700 dark:text-amber-300">{{ updateCount }} with updates</span></template>
            </h2>
            <button type="button" class="docs-label transition-colors hover:text-red-600 dark:hover:text-red-400" @click="clearAll">Clear the list ×</button>
          </div>

          <!-- One command for every update -->
          <div v-if="updateCount" class="code-surface flex items-stretch !border-x-0 !border-t-0">
            <span class="hidden items-center border-r border-white/10 px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500 sm:flex">update all</span>
            <code class="min-w-0 flex-1 truncate px-4 py-3 font-mono text-[12.5px] text-zinc-200"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ UPDATE_ALL }}</code>
            <button
              type="button"
              class="w-16 shrink-0 border-l border-white/10 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
              :aria-label="copied === 'all' ? 'Copied' : `Copy: ${UPDATE_ALL}`"
              @click="copy(UPDATE_ALL, 'all')"
            >
              {{ copied === 'all' ? 'OK' : 'copy' }}
            </button>
          </div>

          <div class="inst-row docs-label hidden border-b border-dashed border-line py-2 lg:grid" aria-hidden="true">
            <span>#</span><span>skill</span><span>installed for</span><span>status</span>
          </div>
          <ul>
            <li v-for="(g, n) in groups" :key="g.slug" class="inst-row grid border-b border-line py-4 last:border-b-0">
              <span class="docs-label pt-1 tabular-nums">{{ String(n + 1).padStart(2, '0') }}</span>
              <div class="min-w-0">
                <NuxtLink v-if="g.skill" :to="`/${g.slug}`" class="font-semibold text-on-surface underline-offset-4 hover:underline">{{ g.skill.title }}</NuxtLink>
                <span v-else class="font-semibold text-on-surface">{{ g.slug }}</span>
                <p class="mt-0.5 truncate font-mono text-[11px] text-on-surface-variant">{{ g.slug }}</p>
              </div>

              <ul class="col-start-2 flex flex-wrap content-start gap-1.5 lg:col-start-auto" aria-label="Installed for">
                <li v-for="i in g.rows" :key="`${i.agent}-${i.scope}`" class="inline-flex items-stretch border border-line bg-background font-mono text-[11px]">
                  <span class="flex items-center gap-1.5 py-1 pl-2 pr-1.5">
                    <span class="text-on-surface">{{ agentName(i.agent) }}</span>
                    <span class="text-on-surface-variant">{{ i.scope === 'global' ? 'global' : 'project' }}</span>
                    <span v-if="i.version" class="text-on-surface-variant">v{{ i.version }}</span>
                  </span>
                  <button
                    type="button"
                    class="flex w-6 items-center justify-center border-l border-line text-on-surface-variant transition-colors hover:bg-fill hover:text-red-600 dark:hover:text-red-400"
                    :aria-label="`Remove ${g.slug} for ${agentName(i.agent)} (${i.scope}) from this list`"
                    @click="remove(i)"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              </ul>

              <p class="col-start-2 flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.1em] lg:col-start-auto lg:pt-1.5" :class="STATUS_TONE[g.status].text">
                <span class="h-2 w-2 shrink-0" :class="STATUS_TONE[g.status].mark" aria-hidden="true"></span>
                <span>{{ STATUS_TEXT[g.status] }}<span v-if="g.status === 'update'" class="normal-case">&nbsp;v{{ g.skill!.version }}</span></span>
              </p>

              <div v-if="g.status === 'update'" class="code-surface flex items-stretch [grid-column:2/-1]">
                <code class="min-w-0 flex-1 px-4 py-2.5 font-mono text-[12.5px] leading-relaxed text-zinc-200 [overflow-wrap:anywhere]"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ updateCommand(g) }}</code>
                <button
                  type="button"
                  class="w-16 shrink-0 border-l border-white/10 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                  :aria-label="copied === g.slug ? 'Copied' : `Copy: ${updateCommand(g)}`"
                  @click="copy(updateCommand(g), g.slug)"
                >
                  {{ copied === g.slug ? 'OK' : 'copy' }}
                </button>
              </div>
            </li>
          </ul>
          <p class="border-t border-line px-4 py-3 text-xs leading-relaxed text-on-surface-variant">
            Removing a row only changes this list. To uninstall, run <code class="inline-code">npx panha-skills remove &lt;name&gt;</code>.
          </p>
        </section>

        <!-- Empty -->
        <section v-else class="bracketed mt-6 border border-line bg-card" aria-labelledby="empty-title">
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <span class="docs-label">// installed</span>
            <span class="docs-label tabular-nums">0 skills</span>
          </div>
          <div class="flex flex-col items-center px-6 py-14 text-center">
            <p class="font-mono text-[13px] text-on-surface-variant">$ panha-skills dashboard <span class="text-on-surface">→ no list yet</span></p>
            <h2 id="empty-title" class="mt-3 font-semibold text-on-surface">Nothing here yet</h2>
            <p class="mx-auto mt-1 max-w-md text-sm text-on-surface-variant">
              The site can't see your computer. Run this in your project and open the link it prints:
            </p>
            <div class="code-surface mt-6 flex w-full max-w-sm items-stretch text-left">
              <code class="min-w-0 flex-1 truncate px-4 py-3 font-mono text-[12.5px] text-zinc-200"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ DASHBOARD }}</code>
              <button
                type="button"
                class="w-16 shrink-0 border-l border-white/10 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                :aria-label="copied === 'dashboard' ? 'Copied' : `Copy: ${DASHBOARD}`"
                @click="copy(DASHBOARD, 'dashboard')"
              >
                {{ copied === 'dashboard' ? 'OK' : 'copy' }}
              </button>
            </div>
          </div>
        </section>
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
import { useClipboard } from '~/composables/useClipboard'
import { rowsFromLink, useInstalledSkills, type InstalledSkill } from '~/composables/useInstalledSkills'
import { useSkillsAuth } from '~/composables/useSkillsAuth'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

definePageMeta({ layout: 'skills' })
useHead({ title: `Installed skills · ${SKILLS_SEO.suffix}`, meta: [{ name: 'robots', content: 'noindex' }] })

type GroupStatus = 'update' | 'current' | 'unknown' | 'external'
const STATUS_TEXT: Record<GroupStatus, string> = {
  update: 'Update available:',
  current: 'Up to date',
  unknown: 'Version unknown',
  external: 'Not in the registry',
}
/** Square status markers: green only when up to date, amber for an update, hollow otherwise. */
const STATUS_TONE: Record<GroupStatus, { mark: string; text: string }> = {
  update: { mark: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' },
  current: { mark: 'bg-primary', text: 'text-on-surface' },
  unknown: { mark: 'border border-on-surface-variant/60', text: 'text-on-surface-variant' },
  external: { mark: 'border border-dashed border-on-surface-variant/60', text: 'text-on-surface-variant' },
}
const UPDATE_ALL = 'npx panha-skills update'
const DASHBOARD = 'npx panha-skills dashboard'

const { user } = useSkillsAuth()
const { skills, load } = useAgentSkills()
const { items, ready, init, importRows, remove, clear } = useInstalledSkills()
const { copied, copy } = useClipboard(2000)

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

const updateCommand = (g: { slug: string; rows: InstalledSkill[] }) =>
  `npx panha-skills update ${g.slug}${g.rows.every(r => r.scope === 'global') ? ' --global' : ''}`

const readouts = computed<ReadoutItem[]>(() => {
  const known = ready.value && !!skills.value
  const current = groups.value.filter(g => g.status === 'current').length
  return [
    { label: 'skills', value: ready.value ? groups.value.length : '--' },
    { label: 'up to date', value: known ? current : '--', live: known && current > 0 },
    { label: 'updates', value: known ? updateCount.value : '--' },
  ]
})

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

<style scoped>
/* "#  skill  installed for  status": the header and the rows share these columns (display is set in the markup). */
.inst-row {
  @apply grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 px-4 lg:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.35fr)_13rem];
}
.inline-code {
  @apply border border-line bg-background px-1 py-px font-mono text-[12px] text-on-surface;
}
</style>
