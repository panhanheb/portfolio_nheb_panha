<template>
  <div>
    <SkillsPageHeader
      eyebrow="Tag"
      :lead="results ? (results.length ? `${results.length} ${results.length === 1 ? 'skill' : 'skills'} with this tag.` : 'No skills have this tag yet.') : undefined"
    >
      <template #title>Skills tagged <span class="text-primary">{{ name }}</span></template>
    </SkillsPageHeader>

    <section class="pb-20 md:pb-28">
      <div class="container-page">
        <div v-if="!results" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          <div v-for="n in 3" :key="n" class="card h-64 animate-pulse bg-surface"></div>
        </div>
        <div v-else-if="results.length" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <AgentSkillCard
            v-for="(s, i) in results"
            :key="s.slug"
            v-reveal="Math.min(i, 5) * 70"
            v-tilt
            :skill="s"
            :href="`/${s.slug}`"
          />
        </div>
        <div v-else class="card flex flex-col items-center px-6 py-14 text-center">
          <span class="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">{{ failed ? 'cloud_off' : 'sell' }}</span>
          <p class="mt-3 font-medium text-on-surface">{{ failed ? 'The skills could not be loaded.' : 'Nothing is tagged with this yet.' }}</p>
          <NuxtLink to="/" class="btn-secondary mt-5">Browse all skills</NuxtLink>
        </div>

        <section v-if="tags?.length" class="mt-16" aria-labelledby="other-tags">
          <h2 id="other-tags" class="text-sm font-semibold uppercase tracking-wider text-on-surface-variant">All tags</h2>
          <ul class="mt-4 flex flex-wrap gap-2">
            <li v-for="t in tags" :key="t.slug">
              <NuxtLink
                :to="`/tags/${t.slug}`"
                class="chip !rounded-full !px-3 !py-1.5 !text-sm transition-colors hover:!border-primary/40 hover:text-primary"
                :class="t.slug === slug ? '!border-primary/50 !bg-primary/10 text-primary' : '!bg-background'"
                :aria-current="t.slug === slug ? 'page' : undefined"
              >
                {{ t.name }} <span class="text-on-surface-variant/70">{{ t.count }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { SKILLS_SEO, type SkillSummary } from '#shared/skills'
import { slugify } from '#shared/skillFormat'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })

const route = useRoute()
const { search, tags, loadCategories } = useAgentSkills()

const slug = computed(() => String(route.params.tag ?? ''))
const results = ref<SkillSummary[] | null>(null)
const failed = ref(false)

/** The tag as written on the skills (the slug until the tag list loads). */
const name = computed(() =>
  tags.value?.find(t => t.slug === slug.value)?.name ??
  results.value?.flatMap(s => s.tags).find(t => slugify(t) === slug.value) ??
  slug.value.replace(/-/g, ' ')
)

useHead({
  title: () => `Skills tagged “${name.value}” · ${SKILLS_SEO.suffix}`,
  meta: [{ name: 'description', content: () => `Agent skills tagged ${name.value}.` }]
})

let request = 0
const fetchTag = async () => {
  const id = ++request
  results.value = null
  failed.value = false
  try {
    const list = await search({ tag: slug.value })
    if (id === request) results.value = list
  } catch {
    if (id === request) {
      failed.value = true
      results.value = []
    }
  }
}

watch(slug, () => {
  window.scrollTo({ top: 0 })
  fetchTag()
})
fetchTag()
loadCategories().catch(() => {})
</script>
