<template>
  <!-- A bracketed hairline bar: numbered tabs on the left (current one marked like the top bar), sync state on the right. -->
  <div class="bracketed flex flex-col border border-line bg-card sm:flex-row sm:items-stretch sm:justify-between">
    <nav class="flex h-11 min-w-0 overflow-x-auto" aria-label="Dashboard">
      <NuxtLink
        v-for="(l, i) in LINKS"
        :key="l.to"
        :to="l.to"
        class="dash-tab sk-nav-link flex flex-1 shrink-0 justify-center whitespace-nowrap border-r border-line last:border-r-0 sm:flex-none sm:justify-start sm:last:border-r"
        :class="{ 'is-current': route.path === l.to }"
        :aria-current="route.path === l.to ? 'page' : undefined"
      >
        <span class="hidden text-on-surface-variant/60 sm:inline">{{ String(i + 1).padStart(2, '0') }}</span>
        {{ l.label }}
        <span v-if="l.count() !== null" class="tabular-nums text-on-surface-variant">[{{ l.count() }}]</span>
      </NuxtLink>
    </nav>
    <p class="docs-label flex items-center gap-2 border-t border-line px-4 py-2.5 sm:border-l sm:border-t-0">
      <template v-if="user">
        <span class="sk-status shrink-0" aria-hidden="true"></span>
        <span class="truncate">Synced to <span class="normal-case tracking-normal text-on-surface">{{ user.email ?? user.name }}</span></span>
      </template>
      <template v-else>
        <span class="inline-block h-2 w-2 shrink-0 border border-on-surface-variant/60" aria-hidden="true"></span>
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
  { to: '/dashboard', label: 'Overview', count: () => null },
  { to: '/dashboard/installed', label: 'Installed', count: () => (installedReady.value ? new Set(items.value.map(i => i.slug)).size : null) },
  { to: '/dashboard/favorites', label: 'Favorites', count: () => (favoritesReady.value ? favorites.value.length : null) },
]
</script>

<style scoped>
/* The nav scrolls sideways on narrow screens, so the edge sits inside the tab, not over the frame. */
.dash-tab::after {
  bottom: 0;
}
</style>
