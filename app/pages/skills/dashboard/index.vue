<template>
  <div>
    <SkillsPageHeader eyebrow="Developer dashboard" :title="user ? `Welcome back, ${user.name}` : 'Your skills'" lead="Installed skills, favorites and what changed in the registry, in one place." />

    <section class="pb-20 md:pb-28">
      <div class="container-page">
        <RegistryDashboardNav />

        <div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div class="grid content-start gap-6">
            <!-- Numbers -->
            <div class="grid gap-4 sm:grid-cols-3">
              <NuxtLink v-for="s in stats" :key="s.label" :to="s.to" class="card card-hover group p-5">
                <span class="material-symbols-outlined text-[22px]" :class="s.tone" aria-hidden="true">{{ s.icon }}</span>
                <p class="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-on-surface">{{ s.value }}</p>
                <p class="mt-1 text-sm text-on-surface-variant">{{ s.label }}</p>
              </NuxtLink>
            </div>

            <!-- Recently updated -->
            <section class="card p-6" aria-labelledby="recent-title">
              <div class="flex items-center justify-between gap-3">
                <h2 id="recent-title" class="font-semibold text-on-surface">Recently updated in the registry</h2>
                <NuxtLink :to="{ path: '/search', query: { sort: 'updated' } }" class="text-sm font-medium text-primary hover:underline">See all</NuxtLink>
              </div>
              <ul v-if="recent.length" class="mt-4 divide-y divide-line">
                <li v-for="s in recent" :key="s.slug" class="flex items-center gap-4 py-3">
                  <div class="min-w-0 flex-1">
                    <NuxtLink :to="`/${s.slug}`" class="font-medium text-on-surface hover:text-primary">{{ s.title }}</NuxtLink>
                    <p class="truncate text-sm text-on-surface-variant">{{ s.description }}</p>
                  </div>
                  <span v-if="installedVersion(s.slug) && isNewer(s.version, installedVersion(s.slug)!)" class="shrink-0 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    Update: v{{ s.version }}
                  </span>
                  <span v-else class="shrink-0 font-mono text-xs text-on-surface-variant">v{{ s.version }}</span>
                  <time v-if="s.updatedAt" :datetime="s.updatedAt" class="hidden shrink-0 text-xs text-on-surface-variant sm:block">{{ ago(s.updatedAt) }}</time>
                </li>
              </ul>
              <p v-else-if="skills" class="mt-4 text-sm text-on-surface-variant">No skills yet.</p>
              <div v-else class="mt-4 grid gap-3" aria-hidden="true">
                <div v-for="n in 4" :key="n" class="h-10 animate-pulse rounded-lg bg-surface"></div>
              </div>
            </section>
          </div>

          <div class="grid content-start gap-6">
            <!-- Account -->
            <section class="card p-6" aria-labelledby="account-title">
              <h2 id="account-title" class="font-semibold text-on-surface">{{ user ? 'Account' : 'Sync across devices' }}</h2>
              <div v-if="user" class="mt-4 flex items-center gap-3">
                <img v-if="user.avatar" :src="user.avatar" alt="" class="h-10 w-10 rounded-full" referrerpolicy="no-referrer" />
                <span v-else class="material-symbols-outlined text-[40px] text-on-surface-variant" aria-hidden="true">account_circle</span>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-medium text-on-surface">{{ user.name }}</p>
                  <p v-if="user.email" class="truncate text-sm text-on-surface-variant">{{ user.email }}</p>
                </div>
                <button type="button" class="btn-secondary !px-3 !py-1.5 text-xs" @click="signOut">Sign out</button>
              </div>
              <template v-else>
                <p class="mb-4 mt-1 text-sm text-on-surface-variant">Your dashboard works in this browser without an account. Sign in to keep it on every device.</p>
                <RegistrySignIn />
              </template>
            </section>

            <!-- CLI -->
            <section class="card p-6" aria-labelledby="cli-title">
              <h2 id="cli-title" class="font-semibold text-on-surface">From your terminal</h2>
              <p class="mt-1 text-sm text-on-surface-variant">Install, then bring the list here.</p>
              <dl class="mt-4 grid gap-3 text-sm">
                <div v-for="c in COMMANDS" :key="c.cmd">
                  <dt class="mb-1.5 text-xs text-on-surface-variant">{{ c.label }}</dt>
                  <dd><RegistryCommandLine :command="c.cmd" /></dd>
                </div>
              </dl>
              <NuxtLink to="/docs#cli" class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                All commands <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
              </NuxtLink>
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
import { useInstalledSkills } from '~/composables/useInstalledSkills'
import { useSkillFavorites } from '~/composables/useSkillFavorites'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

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

onMounted(() => {
  load()
  favorites.init()
  installed.init()
})

const installedVersion = (slug: string) => installed.items.value.find(i => i.slug === slug && i.version)?.version ?? null

const updates = computed(() => {
  const latest = new Map((skills.value ?? []).map(s => [s.slug, s.version]))
  return new Set(installed.items.value.filter(i => i.version && latest.has(i.slug) && isNewer(latest.get(i.slug)!, i.version)).map(i => i.slug)).size
})

const stats = computed(() => [
  { label: 'Installed skills', value: new Set(installed.items.value.map(i => i.slug)).size, icon: 'download_done', tone: 'text-primary', to: '/dashboard/installed' },
  { label: 'Favorites', value: favorites.favorites.value.length, icon: 'favorite', tone: 'text-rose-500', to: '/dashboard/favorites' },
  { label: 'Updates available', value: updates.value, icon: 'upgrade', tone: updates.value ? 'text-amber-500' : 'text-on-surface-variant', to: '/dashboard/installed' },
])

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
</script>
