<template>
  <div class="flex flex-wrap items-center justify-between gap-4 border-b border-line">
    <nav class="-mb-px flex gap-1 overflow-x-auto" aria-label="Dashboard">
      <NuxtLink
        v-for="l in LINKS"
        :key="l.to"
        :to="l.to"
        class="inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors"
        :class="route.path === l.to ? 'border-primary text-on-surface' : 'border-transparent text-on-surface-variant hover:text-on-surface'"
        :aria-current="route.path === l.to ? 'page' : undefined"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ l.icon }}</span>
        {{ l.label }}
        <span v-if="l.count() !== null" class="rounded-full bg-surface px-1.5 text-xs tabular-nums text-on-surface-variant ring-1 ring-line">{{ l.count() }}</span>
      </NuxtLink>
    </nav>
    <p class="pb-3 text-xs text-on-surface-variant sm:pb-0">
      <template v-if="user">
        <span class="material-symbols-outlined align-[-3px] text-[15px] text-emerald-600 dark:text-emerald-400" aria-hidden="true">cloud_done</span>
        Synced to {{ user.email ?? user.name }}
      </template>
      <template v-else>
        <span class="material-symbols-outlined align-[-3px] text-[15px]" aria-hidden="true">computer</span>
        Saved in this browser
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { useInstalledSkills } from '~/composables/useInstalledSkills'
import { useSkillFavorites } from '~/composables/useSkillFavorites'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

const route = useRoute()
const { user } = useSkillsAuth()
const { favorites, ready: favoritesReady } = useSkillFavorites()
const { items, ready: installedReady } = useInstalledSkills()

const LINKS = [
  { to: '/dashboard', label: 'Overview', icon: 'space_dashboard', count: () => null },
  { to: '/dashboard/installed', label: 'Installed', icon: 'download_done', count: () => (installedReady.value ? new Set(items.value.map(i => i.slug)).size : null) },
  { to: '/dashboard/favorites', label: 'Favorites', icon: 'favorite', count: () => (favoritesReady.value ? favorites.value.length : null) },
]
</script>
