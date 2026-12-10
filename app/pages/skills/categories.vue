<template>
  <div>
    <SkillsPageHeader eyebrow="Browse" title="Skill categories" lead="Every skill sits in one category. Pick one to jump to its skills, or browse by tag below." />

    <section class="pb-20 md:pb-28">
      <div class="container-page">
        <div v-if="loading" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-28 animate-pulse bg-surface"></div>
        </div>

        <div v-else-if="error || !categories?.length" class="card flex flex-col items-center px-6 py-14 text-center">
          <span class="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">{{ error ? 'cloud_off' : 'category' }}</span>
          <p class="mt-3 font-medium text-on-surface">{{ error ? 'The categories could not be loaded.' : 'No categories yet.' }}</p>
          <button v-if="error" type="button" class="btn-secondary mt-5" @click="fetchAll">Try again</button>
          <NuxtLink v-else to="/" class="btn-secondary mt-5">Browse all skills</NuxtLink>
        </div>

        <template v-else>
          <!-- Category cards -->
          <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="(c, i) in categories" :key="c.slug" v-reveal="Math.min(i, 5) * 70">
              <a
                :href="`#${c.slug}`"
                class="card card-hover group flex h-full items-start gap-4 p-5"
                @click.prevent="jumpTo(c.slug)"
              >
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">folder_open</span>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-on-surface">{{ c.name }}</span>
                    <span class="shrink-0 text-xs text-on-surface-variant">{{ c.count }} {{ c.count === 1 ? 'skill' : 'skills' }}</span>
                  </span>
                  <span v-if="c.description" class="mt-1 block text-sm leading-relaxed text-on-surface-variant">{{ c.description }}</span>
                </span>
              </a>
            </li>
          </ul>

          <!-- Each category's skills -->
          <section v-for="c in categories" :id="c.slug" :key="c.slug" class="mt-16 scroll-mt-24" :aria-labelledby="`cat-${c.slug}`">
            <div v-reveal class="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
              <div>
                <h2 :id="`cat-${c.slug}`" class="text-xl font-semibold tracking-tight text-on-surface">{{ c.name }}</h2>
                <p v-if="c.description" class="mt-1 max-w-2xl text-sm text-on-surface-variant">{{ c.description }}</p>
              </div>
              <NuxtLink :to="{ path: '/search', query: { category: c.slug } }" class="inline-flex items-center gap-1 text-sm font-medium text-primary">
                Search in {{ c.name }}
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </NuxtLink>
            </div>
            <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <AgentSkillCard
                v-for="(s, i) in skillsIn(c.slug)"
                :key="s.slug"
                v-reveal="Math.min(i, 5) * 70"
                v-tilt
                :skill="s"
                :href="`/${s.slug}`"
              />
            </div>
          </section>

          <!-- Tags -->
          <section v-if="tags?.length" class="mt-20" aria-labelledby="all-tags">
            <h2 id="all-tags" v-reveal class="text-xl font-semibold tracking-tight text-on-surface">Browse by tag</h2>
            <ul v-reveal class="mt-5 flex flex-wrap gap-2">
              <li v-for="t in tags" :key="t.slug">
                <NuxtLink :to="`/tags/${t.slug}`" class="chip !rounded-full !bg-background !px-3 !py-1.5 !text-sm transition-colors hover:!border-primary/40 hover:text-primary">
                  {{ t.name }} <span class="text-on-surface-variant/70">{{ t.count }}</span>
                </NuxtLink>
              </li>
            </ul>
          </section>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { SKILLS_SEO } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })
useHead({
  title: `Skill categories · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: 'Browse the agent skills by category and tag.' }]
})

const { skills, load, categories, tags, loadCategories } = useAgentSkills()
const loading = ref(true)
const error = ref(false)

const skillsIn = (slug: string) => (skills.value ?? []).filter(s => s.categorySlug === slug)

// The ids are category slugs, which may start with a digit (not a valid CSS selector), so
// scroll with getElementById instead of letting the router resolve the #hash.
const jumpTo = (slug: string) => {
  document.getElementById(slug)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  history.replaceState(history.state, '', `#${slug}`)
}

const fetchAll = async () => {
  loading.value = true
  error.value = false
  try {
    await Promise.all([load(), loadCategories()])
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
  // Opened as /categories#slug: go there once the sections exist.
  await nextTick()
  const hash = decodeURIComponent(window.location.hash.slice(1))
  if (hash) document.getElementById(hash)?.scrollIntoView({ block: 'start' })
}

onMounted(fetchAll)
</script>
