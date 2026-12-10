<template>
  <!-- Hidden until there is at least one skill (agent/*.md, served by /api/skills). -->
  <section v-if="list.length" id="agent-skills" class="section border-b border-line">
    <div class="container-page">
      <div class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading :eyebrow="t('agentSkills.eyebrow')" :title="t('agentSkills.title')" :lead="t('agentSkills.lead')" />
        <a :href="browseHref" class="btn-secondary shrink-0 self-start md:self-auto">
          {{ t('agentSkills.browse') }}
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_outward</span>
        </a>
      </div>

      <div class="mt-12 grid gap-5 sm:grid-cols-2" :class="list.length > 2 ? 'lg:grid-cols-3' : ''">
        <!-- v-reveal (not useScrollAnimate): the cards appear after the fetch, and the directive attaches when each one mounts. -->
        <div v-for="(skill, index) in list" :key="skill.slug" v-reveal="index * 80" class="flex">
          <AgentSkillCard
            v-tilt
            class="w-full"
            :skill="skill"
            :href="skillsUrl(`/${skill.slug}`)"
            :featured-label="t('agentSkills.featured')"
            :min-read="t('agentSkills.minRead')"
            :sections-text="t('agentSkills.sections')"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useI18n } from '~/composables/useI18n'

const { t } = useI18n()
const { skills, load, skillsUrl } = useAgentSkills()

load()

// The skills site is English; the cards link there (skill.example.com/<slug>).
const list = computed(() => (skills.value ?? []).slice(0, 3))
const browseHref = computed(() => skillsUrl('/'))
</script>
