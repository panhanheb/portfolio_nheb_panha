<template>
  <div>
    <SkillsPageHeader eyebrow="Developer dashboard" title="Favorites" lead="Skills you saved, to install later or come back to." />

    <section class="pb-20 md:pb-28">
      <div class="container-page">
        <RegistryDashboardNav />

        <div v-if="!ready || !skills" class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-56 animate-pulse bg-surface"></div>
        </div>
        <template v-else-if="favorites.length">
          <div class="mt-8 flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-on-surface-variant">{{ favorites.length }} {{ favorites.length === 1 ? 'skill' : 'skills' }}</p>
            <RegistryCommandLine v-if="installCommand" :command="installCommand" class="max-w-full" />
          </div>
          <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AgentSkillCard v-for="(s, i) in saved" :key="s.slug" v-reveal="Math.min(i, 5) * 70" :skill="s" :href="`/${s.slug}`" show-stats>
              <template #action>
                <RegistryFavoriteButton :slug="s.slug" :label="s.title" compact />
              </template>
            </AgentSkillCard>
          </div>
          <div v-if="missing.length" class="mt-8 rounded-xl border border-line p-4 text-sm text-on-surface-variant">
            No longer in the registry:
            <span v-for="slug in missing" :key="slug" class="ml-2 inline-flex items-center gap-1 font-mono text-on-surface">
              {{ slug }}
              <button type="button" class="text-on-surface-variant hover:text-red-600" :aria-label="`Remove ${slug} from favorites`" @click="toggle(slug)">
                <span class="material-symbols-outlined align-[-3px] text-[16px]" aria-hidden="true">close</span>
              </button>
            </span>
          </div>
        </template>
        <div v-else class="card mt-8 px-6 py-12 text-center">
          <span class="material-symbols-outlined text-[32px] text-rose-500" aria-hidden="true">favorite</span>
          <h2 class="mt-3 font-semibold text-on-surface">No favorites yet</h2>
          <p class="mx-auto mt-1 max-w-md text-sm text-on-surface-variant">Use the heart on any skill to save it here.</p>
          <NuxtLink to="/" class="btn-primary mt-6">Browse skills</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { SKILLS_SEO, type SkillSummary } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useSkillFavorites } from '~/composables/useSkillFavorites'

definePageMeta({ layout: 'skills' })
useHead({ title: `Favorites · ${SKILLS_SEO.suffix}`, meta: [{ name: 'robots', content: 'noindex' }] })

const { skills, load } = useAgentSkills()
const { favorites, ready, init, toggle } = useSkillFavorites()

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
</script>
