<template>
  <div ref="root" class="relative">
    <!-- A 36px cell at the right end of the top bar (layouts/skills.vue) -->
    <button
      type="button"
      class="flex h-9 items-center gap-2 px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-colors"
      :class="open ? 'bg-fill text-on-surface' : 'text-on-surface-variant hover:bg-fill hover:text-on-surface'"
      :aria-expanded="open"
      aria-haspopup="true"
      :aria-label="user ? `Account: ${user.name}` : 'Sign in'"
      @click="open = !open"
    >
      <template v-if="user">
        <img v-if="user.avatar" :src="user.avatar" alt="" width="24" height="24" class="h-6 w-6 shrink-0 object-cover outline outline-1 -outline-offset-1 outline-line" referrerpolicy="no-referrer" />
        <span v-else class="flex h-6 w-6 shrink-0 items-center justify-center border border-line bg-fill text-[11px] text-on-surface" aria-hidden="true">{{ initial }}</span>
        <span class="hidden max-w-[9rem] truncate sm:inline">{{ user.name }}</span>
      </template>
      <span v-else>sign in</span>
      <span class="text-[9px] text-on-surface-variant/70 transition-transform duration-150" :class="{ 'rotate-180': open }" aria-hidden="true">▼</span>
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition duration-100 ease-in"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <!-- Lines up with the bar's right edge, 8px below it (the bar is 48px; this button sits 6px in). -->
      <div v-if="open" class="glass bracketed !absolute right-[-7px] !bg-card top-[calc(100%+14px)] z-50 w-80 max-w-[calc(100vw-1.5rem)]" role="dialog" aria-label="Account">
        <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <span class="docs-label">// account</span>
          <span class="docs-label flex items-center gap-1.5">
            <template v-if="user"><span class="sk-status" aria-hidden="true"></span>synced</template>
            <template v-else>guest</template>
          </span>
        </div>

        <template v-if="user">
          <div class="flex items-center gap-3 border-b border-line px-4 py-3">
            <img v-if="user.avatar" :src="user.avatar" alt="" width="36" height="36" class="h-9 w-9 shrink-0 object-cover outline outline-1 -outline-offset-1 outline-line" referrerpolicy="no-referrer" />
            <span v-else class="flex h-9 w-9 shrink-0 items-center justify-center border border-line bg-fill font-mono text-sm text-on-surface" aria-hidden="true">{{ initial }}</span>
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-on-surface">{{ user.name }}</p>
              <p v-if="user.email" class="truncate font-mono text-[11px] text-on-surface-variant">{{ user.email }}</p>
            </div>
          </div>
          <nav aria-label="Dashboard">
            <NuxtLink
              v-for="(l, i) in LINKS"
              :key="l.to"
              :to="l.to"
              class="menu-row border-b border-line"
              :class="{ 'is-current': route.path === l.to }"
              @click="open = false"
            >
              <span class="text-on-surface-variant/60">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="flex-1">{{ l.label }}</span>
              <span class="menu-go" aria-hidden="true">→</span>
            </NuxtLink>
            <button type="button" class="menu-row w-full text-left" @click="signOut(); open = false">
              <span class="text-on-surface-variant/60" aria-hidden="true">··</span>
              <span class="flex-1">Sign out</span>
              <span class="menu-go" aria-hidden="true">↩</span>
            </button>
          </nav>
        </template>
        <template v-else>
          <div class="p-4">
            <p class="mb-3 text-sm font-semibold text-on-surface">Sign in to the skills registry</p>
            <RegistrySignIn @done="open = false" />
          </div>
          <NuxtLink to="/dashboard" class="menu-row border-t border-line !normal-case !tracking-normal" @click="open = false">
            <span class="flex-1">Or open the dashboard without an account</span>
            <span class="menu-go" aria-hidden="true">→</span>
          </NuxtLink>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useSkillsAuth } from '~/composables/useSkillsAuth'

const LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/dashboard/installed', label: 'Installed skills' },
  { to: '/dashboard/favorites', label: 'Favorites' },
]

const route = useRoute()
const { user, init, signOut } = useSkillsAuth()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
/** Stands in for an avatar when the account has none. */
const initial = computed(() => (user.value?.name.trim()[0] ?? '?').toUpperCase())

const onDocClick = (e: MouseEvent) => { if (open.value && !root.value?.contains(e.target as Node)) open.value = false }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') open.value = false }

onMounted(() => {
  init()
  // Back from a GitHub sign-in that failed: open the menu so its message shows.
  if (typeof route.query.auth_error === 'string') open.value = true
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
/* Hairline rows: "01  Installed skills  →" */
.menu-row {
  @apply flex items-center gap-3 px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-on-surface-variant transition-colors hover:bg-fill hover:text-on-surface;
}
.menu-row.is-current {
  @apply bg-fill text-on-surface;
  box-shadow: inset 2px 0 0 rgb(var(--accent-rgb));
}
.menu-go {
  @apply text-on-surface-variant/60 transition-transform duration-150;
}
.menu-row:hover .menu-go,
.menu-row:focus-visible .menu-go {
  @apply translate-x-0.5 text-on-surface;
}
@media (prefers-reduced-motion: reduce) {
  .menu-go {
    transition: none;
  }
}
</style>
