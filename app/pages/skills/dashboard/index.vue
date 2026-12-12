<template>
  <div>
    <SkillsPageHeader eyebrow="Developer dashboard" :title="user ? `Welcome back, ${user.name}` : 'Your skills'" lead="Installed skills, favorites and what changed in the registry, in one place.">
      <RegistryReadout :items="readouts" />
    </SkillsPageHeader>

    <section class="relative pb-20 pt-8 md:pb-28 md:pt-10">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <div class="container-page">
        <RegistryDashboardNav />

        <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div class="grid min-w-0 grid-cols-1 content-start gap-6">
            <!-- Numbers -->
            <section class="bracketed border border-line bg-card" aria-labelledby="stats-title">
              <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <h2 id="stats-title" class="docs-label"><span aria-hidden="true">// </span>At a glance</h2>
                <span class="docs-label">{{ lastImport ? 'imported ' + ago(lastImport) : 'no import yet' }}</span>
              </div>
              <div class="overflow-clip">
                <div class="sk-cells grid-cols-3">
                  <NuxtLink
                    v-for="(s, i) in stats"
                    :key="s.label"
                    :to="s.to"
                    class="bracketed bracketed-hover group flex flex-col p-3.5 transition-colors hover:bg-fill/40 sm:p-5"
                  >
                    <span class="docs-label flex items-center gap-2">
                      <span class="text-on-surface">{{ pad(i + 1) }}</span>
                      <span class="hidden h-px flex-1 border-t border-dotted border-on-surface-variant/40 sm:block" aria-hidden="true"></span>
                      <span class="hidden sm:inline">{{ s.tag }}</span>
                    </span>
                    <span class="mt-3 flex items-center gap-2.5 font-mono text-[1.75rem] font-medium sm:mt-5 sm:gap-3 sm:text-[2.5rem] leading-none tabular-nums tracking-tight text-on-surface">
                      <span v-if="s.marker" class="h-2.5 w-2.5 shrink-0" :class="s.marker" aria-hidden="true"></span>{{ pad(s.value) }}
                    </span>
                    <span class="mt-2 text-xs text-on-surface-variant sm:text-sm">{{ s.label }}</span>
                    <span class="sk-dash mt-5 hidden items-center justify-between pt-2.5 sm:flex font-mono text-[11px] text-on-surface-variant transition-colors group-hover:text-on-surface">
                      <span>{{ s.note }}</span><span aria-hidden="true">open →</span>
                    </span>
                  </NuxtLink>
                </div>
              </div>
            </section>

            <!-- Recently updated -->
            <section class="bracketed min-w-0 border border-line bg-card" aria-labelledby="recent-title">
              <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <h2 id="recent-title" class="docs-label"><span aria-hidden="true">// </span>Recently updated in the registry</h2>
                <NuxtLink :to="{ path: '/search', query: { sort: 'updated' } }" class="docs-label shrink-0 transition-colors hover:text-on-surface">See all →</NuxtLink>
              </div>
              <div class="recent-row docs-label hidden border-b border-dashed border-line py-2 sm:grid" aria-hidden="true">
                <span>#</span><span>skill</span><span>version</span><span class="text-right">updated</span>
              </div>
              <ul v-if="recent.length">
                <li v-for="(s, i) in recent" :key="s.slug" class="recent-row grid border-b border-line py-3 transition-colors last:border-b-0 hover:bg-fill/40">
                  <span class="docs-label tabular-nums">{{ pad(i + 1) }}</span>
                  <div class="min-w-0">
                    <NuxtLink :to="`/${s.slug}`" class="font-medium text-on-surface underline-offset-4 hover:underline">{{ s.title }}</NuxtLink>
                    <p class="truncate text-sm text-on-surface-variant">{{ s.description }}</p>
                  </div>
                  <span v-if="installedVersion(s.slug) && isNewer(s.version, installedVersion(s.slug)!)" class="flex items-center gap-1.5 font-mono text-[11px] text-amber-700 dark:text-amber-300">
                    <span class="h-2 w-2 shrink-0 bg-amber-500" aria-hidden="true"></span>Update: v{{ s.version }}
                  </span>
                  <span v-else class="font-mono text-[12px] text-on-surface-variant">v{{ s.version }}</span>
                  <time v-if="s.updatedAt" :datetime="s.updatedAt" class="hidden text-right font-mono text-[11px] text-on-surface-variant sm:block">{{ ago(s.updatedAt) }}</time>
                </li>
              </ul>
              <p v-else-if="skills" class="px-4 py-10 text-center font-mono text-[13px] text-on-surface-variant">No skills yet.</p>
              <div v-else aria-hidden="true">
                <div v-for="n in 4" :key="n" class="h-[4.25rem] animate-pulse border-b border-line bg-fill/40 last:border-b-0"></div>
              </div>
            </section>
          </div>

          <div class="grid min-w-0 grid-cols-1 content-start gap-6">
            <!-- Account -->
            <section class="bracketed border border-line bg-card" aria-labelledby="account-title">
              <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <h2 id="account-title" class="docs-label"><span aria-hidden="true">// </span>{{ user ? 'Account' : 'Sync across devices' }}</h2>
                <span class="docs-label flex items-center gap-1.5">
                  <template v-if="user"><span class="sk-status" aria-hidden="true"></span>synced</template>
                  <template v-else>local</template>
                </span>
              </div>
              <div v-if="user" class="flex items-center gap-3 p-4">
                <img v-if="user.avatar" :src="user.avatar" alt="" width="40" height="40" class="h-10 w-10 shrink-0 object-cover outline outline-1 -outline-offset-1 outline-line" referrerpolicy="no-referrer" />
                <span v-else class="flex h-10 w-10 shrink-0 items-center justify-center border border-line bg-fill font-mono text-sm text-on-surface" aria-hidden="true">{{ user.name.trim().charAt(0).toUpperCase() || '?' }}</span>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-medium text-on-surface">{{ user.name }}</p>
                  <p v-if="user.email" class="truncate font-mono text-[11px] text-on-surface-variant">{{ user.email }}</p>
                </div>
                <button type="button" class="btn-secondary shrink-0 rounded-none !px-3 !py-1.5 text-xs" @click="signOut">Sign out</button>
              </div>
              <div v-else class="p-4">
                <p class="mb-4 text-sm leading-relaxed text-on-surface-variant">Your dashboard works in this browser without an account. Sign in to keep it on every device.</p>
                <RegistrySignIn />
              </div>
            </section>

            <!-- CLI -->
            <section class="bracketed border border-line bg-card" aria-labelledby="cli-title">
              <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <h2 id="cli-title" class="docs-label"><span aria-hidden="true">// </span>From your terminal</h2>
                <span class="docs-label tabular-nums">{{ pad(COMMANDS.length) }} cmds</span>
              </div>
              <p class="px-4 py-3 text-sm text-on-surface-variant">Install, then bring the list here.</p>
              <ul class="code-surface !border-x-0">
                <li v-for="c in COMMANDS" :key="c.cmd" class="flex items-stretch border-b border-white/10 last:border-b-0">
                  <div class="min-w-0 flex-1 px-4 py-2.5">
                    <p class="font-mono text-[11px] text-zinc-500"># {{ c.label }}</p>
                    <code class="mt-0.5 block font-mono text-[12.5px] leading-relaxed text-zinc-200 [overflow-wrap:anywhere]"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ c.cmd }}</code>
                  </div>
                  <button
                    type="button"
                    class="w-14 shrink-0 border-l border-white/10 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                    :aria-label="copied === c.cmd ? 'Copied' : `Copy: ${c.cmd}`"
                    @click="copy(c.cmd, c.cmd)"
                  >
                    {{ copied === c.cmd ? 'OK' : 'copy' }}
                  </button>
                </li>
              </ul>
              <div class="px-4 py-2.5">
                <NuxtLink to="/docs#cli" class="docs-label transition-colors hover:text-on-surface">All commands →</NuxtLink>
              </div>
            </section>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { isNewer } from '#shared/semver'
import { SKILLS_SEO } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useClipboard } from '~/composables/useClipboard'
import { useInstalledSkills } from '~/composables/useInstalledSkills'
import { useSkillFavorites } from '~/composables/useSkillFavorites'
import { useSkillsAuth } from '~/composables/useSkillsAuth'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

definePageMeta({ layout: 'skills' })
useHead({ title: `Dashboard · ${SKILLS_SEO.suffix}`, meta: [{ name: 'robots', content: 'noindex' }] })

const COMMANDS = [
  { label: 'Install a skill for your agents', cmd: 'npx panha-skills add flutter-development' },
  { label: 'Update everything installed', cmd: 'npx panha-skills update' },
  { label: 'Show your installed skills here', cmd: 'npx panha-skills dashboard' },
]

const { user, signOut } = useSkillsAuth()
const { skills, load } = useAgentSkills()
const favorites = useSkillFavorites()
const installed = useInstalledSkills()
const { copied, copy } = useClipboard(2000)

onMounted(() => {
  load()
  favorites.init()
  installed.init()
})

const pad = (n: number) => String(n).padStart(2, '0')

const installedVersion = (slug: string) => installed.items.value.find(i => i.slug === slug && i.version)?.version ?? null

const updates = computed(() => {
  const latest = new Map((skills.value ?? []).map(s => [s.slug, s.version]))
  return new Set(installed.items.value.filter(i => i.version && latest.has(i.slug) && isNewer(latest.get(i.slug)!, i.version)).map(i => i.slug)).size
})

const stats = computed(() => [
  { label: 'Installed skills', tag: 'installed', value: new Set(installed.items.value.map(i => i.slug)).size, note: 'from the cli', marker: '', to: '/dashboard/installed' },
  { label: 'Favorites', tag: 'saved', value: favorites.favorites.value.length, note: 'saved here', marker: '', to: '/dashboard/favorites' },
  {
    label: 'Updates available',
    tag: 'updates',
    value: updates.value,
    note: updates.value ? 'run update' : 'none pending',
    // Amber when something changed; nothing to mark otherwise.
    marker: updates.value ? 'bg-amber-500' : '',
    to: '/dashboard/installed',
  },
])

/** When the installed list last came from the CLI (newest row). */
const lastImport = computed(() => installed.items.value.reduce<string | null>((max, i) => (!max || i.installedAt > max ? i.installedAt : max), null))

const recent = computed(() => [...(skills.value ?? [])]
  .filter(s => s.updatedAt)
  .sort((a, b) => Date.parse(b.updatedAt!) - Date.parse(a.updatedAt!))
  .slice(0, 6))

const ago = (iso: string) => {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)
  if (days < 1) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days} days ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const readouts = computed<ReadoutItem[]>(() => {
  const latest = recent.value[0]?.updatedAt
  return [
    { label: 'skills', value: skills.value ? skills.value.length : '--', live: !!skills.value?.length },
    { label: 'updated', value: latest ? ago(latest) : '--' },
    { label: 'sync', value: user.value ? 'on' : 'off', live: !!user.value },
  ]
})
</script>

<style scoped>
/* "#  skill  version  updated": the header and the rows share these columns (display is set in the markup). */
.recent-row {
  @apply grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-4 px-4 sm:grid-cols-[2rem_minmax(0,1fr)_8.5rem_6rem];
}
</style>
