<template>
  <HeroSection />
  <About />
  <WorkTimeline />
  <Education />
  <Research />
  <Portfolio />
  <Skills />
  <Blog />
  <AgentSkills />
  <ExperienceContact />
</template>

<script setup lang="ts">
import { useSiteContent } from '~/composables/useSiteContent'

// Pull the latest website content from Supabase (defaults show until it arrives).
useSiteContent().load()
</script>
