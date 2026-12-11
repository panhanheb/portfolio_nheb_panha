<template>
  <div ref="root" class="relative">
    <button
      type="button"
      class="flex h-9 items-center gap-2 rounded-lg border border-line px-1.5 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface sm:px-2.5"
      :aria-expanded="open"
      aria-haspopup="true"
      :aria-label="user ? `Account: ${user.name}` : 'Sign in'"
      @click="open = !open"
    >
      <img v-if="user?.avatar" :src="user.avatar" alt="" class="h-6 w-6 rounded-full" referrerpolicy="no-referrer" />
      <span v-else class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ user ? 'account_circle' : 'login' }}</span>
      <span class="hidden max-w-[9rem] truncate sm:inline">{{ user ? user.name : 'Sign in' }}</span>
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition duration-100 ease-in"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div v-if="open" class="glass absolute right-0 top-11 z-50 w-72 rounded-xl p-4 shadow-xl shadow-black/10" role="dialog" aria-label="Account">
        <template v-if="user">
          <p class="truncate text-sm font-semibold text-on-surface">{{ user.name }}</p>
          <p v-if="user.email" class="truncate text-xs text-on-surface-variant">{{ user.email }}</p>
          <nav class="mt-3 grid gap-0.5 border-t border-line pt-3 text-sm" aria-label="Dashboard">
            <NuxtLink v-for="l in LINKS" :key="l.to" :to="l.to" class="menu-link" @click="open = false">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ l.icon }}</span>{{ l.label }}
            </NuxtLink>
            <button type="button" class="menu-link text-left" @click="signOut(); open = false">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>Sign out
            </button>
          </nav>
        </template>
        <template v-else>
          <p class="mb-3 text-sm font-semibold text-on-surface">Sign in to the skills registry</p>
          <RegistrySignIn @done="open = false" />
          <NuxtLink to="/dashboard" class="mt-3 block text-center text-xs text-on-surface-variant hover:text-primary" @click="open = false">
            Or open the dashboard without an account
          </NuxtLink>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

const LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  { to: '/dashboard/installed', label: 'Installed skills', icon: 'download_done' },
  { to: '/dashboard/favorites', label: 'Favorites', icon: 'favorite' },
]

const { user, init, signOut } = useSkillsAuth()
const open = ref(false)
const root = ref<HTMLElement | null>(null)

const onDocClick = (e: MouseEvent) => { if (open.value && !root.value?.contains(e.target as Node)) open.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') open.value = false }

onMounted(() => {
  init()
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
.menu-link {
  @apply flex items-center gap-2.5 rounded-md px-2 py-1.5 text-on-surface-variant transition-colors hover:bg-surface hover:text-on-surface;
}
</style>
