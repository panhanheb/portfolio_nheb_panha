<template>
  <div>
    <SkillsPageHeader eyebrow="Developer dashboard" title="Favorites" lead="Skills you saved, to install later or come back to.">
      <RegistryReadout :items="readouts" />
    </SkillsPageHeader>

    <section class="relative pb-20 pt-8 md:pb-28 md:pt-10">
      <DocsRuler class="left-0 hidden md:block" />
      <DocsRuler side="right" class="right-0 hidden md:block" />

      <div class="container-page">
        <RegistryDashboardNav />

        <div v-if="!ready || !skills" class="bracketed mt-6 border border-line bg-card" aria-hidden="true">
          <div class="h-10 border-b border-line"></div>
          <div class="overflow-clip">
            <div class="sk-cells sm:grid-cols-2 lg:grid-cols-3">
              <div v-for="n in 3" :key="n" class="h-60 animate-pulse bg-fill/40"></div>
            </div>
          </div>
        </div>
        <section v-else-if="favorites.length" class="bracketed mt-6 border border-line bg-card" aria-labelledby="favorites-title">
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <h2 id="favorites-title" class="docs-label"><span aria-hidden="true">// </span>Saved skills</h2>
            <p class="docs-label tabular-nums">{{ favorites.length }} {{ favorites.length === 1 ? 'skill' : 'skills' }}</p>
          </div>

          <!-- One command for every saved skill the CLI can install -->
          <div v-if="installCommand" class="code-surface flex items-stretch !border-x-0 !border-t-0">
            <span class="hidden items-center border-r border-white/10 px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500 sm:flex">install all</span>
            <code class="min-w-0 flex-1 px-4 py-3 font-mono text-[12.5px] leading-relaxed text-zinc-200 [overflow-wrap:anywhere]"><span class="text-zinc-500" aria-hidden="true">$ </span>{{ installCommand }}</code>
            <button
              type="button"
              class="w-16 shrink-0 border-l border-white/10 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
              :aria-label="copied === 'install' ? 'Copied' : `Copy: ${installCommand}`"
              @click="copy(installCommand, 'install')"
            >
              {{ copied === 'install' ? 'OK' : 'copy' }}
            </button>
          </div>

          <div v-if="saved.length" class="overflow-clip">
            <div class="sk-cells sm:grid-cols-2 lg:grid-cols-3">
              <RegistrySkillCell
                v-for="(s, i) in saved"
                :key="s.slug"
                v-reveal="Math.min(i, 5) * 50"
                :skill="s"
                :index="i + 1"
                :href="`/${s.slug}`"
              >
                <template #action>
                  <RegistryFavoriteButton :slug="s.slug" :label="s.title" compact />
                </template>
              </RegistrySkillCell>
            </div>
          </div>

          <div v-if="missing.length" class="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line px-4 py-3">
            <span class="docs-label">No longer in the registry:</span>
            <span v-for="slug in missing" :key="slug" class="inline-flex items-stretch border border-line bg-background font-mono text-[12px] text-on-surface">
              <span class="px-2 py-0.5">{{ slug }}</span>
              <button
                type="button"
                class="flex w-6 items-center justify-center border-l border-line text-on-surface-variant transition-colors hover:bg-fill hover:text-red-600 dark:hover:text-red-400"
                :aria-label="`Remove ${slug} from favorites`"
                @click="toggle(slug)"
              >
                <span aria-hidden="true">×</span>
              </button>
            </span>
          </div>
        </section>
        <section v-else class="bracketed mt-6 border border-line bg-card" aria-labelledby="empty-title">
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <span class="docs-label">// saved skills</span>
            <span class="docs-label tabular-nums">0 skills</span>
          </div>
          <div class="flex flex-col items-center px-6 py-14 text-center">
            <p class="font-mono text-[13px] text-on-surface-variant">$ favorites <span class="text-on-surface">→ 0 saved</span></p>
            <h2 id="empty-title" class="mt-3 font-semibold text-on-surface">No favorites yet</h2>
            <p class="mx-auto mt-1 max-w-md text-sm text-on-surface-variant">Use the heart on any skill to save it here.</p>
            <NuxtLink to="/" class="btn-primary mt-6 rounded-none">Browse skills <span aria-hidden="true">→</span></NuxtLink>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { SKILLS_SEO, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useClipboard } from '~/composables/useClipboard'
import { useSkillFavorites } from '~/composables/useSkillFavorites'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

definePageMeta({ layout: 'skills' })
useHead({ title: `Favorites · ${SKILLS_SEO.suffix}`, meta: [{ name: 'robots', content: 'noindex' }] })

const { skills, load } = useAgentSkills()
const { favorites, ready, init, toggle } = useSkillFavorites()
const { copied, copy } = useClipboard(2000)

onMounted(() => {
  load()
  init()
})

const bySlug = computed(() => new Map((skills.value ?? []).map(s => [s.slug, s])))
const saved = computed(() => favorites.value.map(slug => bySlug.value.get(slug)).filter((s): s is SkillSummary => !!s))
const missing = computed(() => (skills.value ? favorites.value.filter(slug => !bySlug.value.has(slug)) : []))
/** One command for every saved skill the CLI can install. */
const installCommand = computed(() => {
  const names = saved.value.filter(s => s.installable).map(s => s.slug)
  return names.length > 1 ? `npx panha-skills add ${names.join(' ')}` : ''
})

const readouts = computed<ReadoutItem[]>(() => {
  const known = ready.value && !!skills.value
  return [
    { label: 'saved', value: ready.value ? favorites.value.length : '--' },
    { label: 'cli', value: known ? saved.value.filter(s => s.installable).length : '--' },
    { label: 'missing', value: known ? missing.value.length : '--' },
  ]
})
</script>
