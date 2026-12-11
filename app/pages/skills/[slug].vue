<template>
  <div>
    <!-- Loading -->
    <div v-if="status === 'loading'" class="container-page py-14" aria-busy="true">
      <div class="h-4 w-40 animate-pulse rounded bg-surface"></div>
      <div class="mt-8 h-10 w-2/3 animate-pulse rounded-lg bg-surface"></div>
      <div class="mt-5 h-5 w-full max-w-2xl animate-pulse rounded bg-surface"></div>
      <div class="mt-2 h-5 w-1/2 max-w-xl animate-pulse rounded bg-surface"></div>
      <div class="mt-12 h-72 animate-pulse rounded-2xl bg-surface"></div>
    </div>

    <!-- Not found / error -->
    <section v-else-if="status !== 'ready' || !skill" class="hero-in container-page flex flex-col items-center py-28 text-center">
      <span class="material-symbols-outlined text-[40px] text-on-surface-variant" aria-hidden="true">{{ status === 'missing' ? 'search_off' : 'cloud_off' }}</span>
      <h1 class="mt-4 text-2xl font-semibold tracking-tight text-on-surface">
        {{ status === 'missing' ? 'Skill not found' : 'This skill could not be loaded' }}
      </h1>
      <p class="mt-2 text-on-surface-variant">
        {{ status === 'missing' ? 'It may have been renamed or removed.' : 'Check your connection and try again.' }}
      </p>
      <div class="mt-7 flex gap-3">
        <button v-if="status === 'error'" type="button" class="btn-secondary" @click="fetchSkill">Try again</button>
        <NuxtLink to="/" class="btn-primary">Browse all skills</NuxtLink>
      </div>
    </section>

    <template v-else>
      <!-- Header -->
      <!-- Same backdrop and interactive grid as the home hero; the lines ease in with a short stagger. -->
      <section class="relative isolate overflow-hidden border-b border-line bg-surface">
        <div aria-hidden="true" class="hero-backdrop pointer-events-none absolute inset-0 -z-10"></div>
        <HeroGrid />

        <div class="container-page py-10 sm:py-14">
          <nav class="hero-in" style="--d: 0ms" aria-label="Breadcrumb">
            <ol class="flex flex-wrap items-center gap-1 text-sm text-on-surface-variant">
              <li><NuxtLink to="/" class="transition-colors hover:text-primary">Skills</NuxtLink></li>
              <li aria-hidden="true" class="material-symbols-outlined text-[16px]">chevron_right</li>
              <li><NuxtLink :to="`/categories#${skill.categorySlug}`" class="transition-colors hover:text-primary">{{ skill.category }}</NuxtLink></li>
              <li aria-hidden="true" class="material-symbols-outlined text-[16px]">chevron_right</li>
              <li aria-current="page" class="font-medium text-on-surface">{{ skill.title }}</li>
            </ol>
          </nav>

          <div class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-12">
            <div>
              <div class="hero-in flex flex-wrap items-center gap-2.5" style="--d: 60ms">
                <NuxtLink :to="`/categories#${skill.categorySlug}`" class="eyebrow hover:underline">{{ skill.category }}</NuxtLink>
                <span class="rounded-full border border-line bg-background px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">v{{ skill.version }}</span>
                <span
                  v-if="skill.installable"
                  class="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[11px] text-primary"
                  title="In the GitHub repository: installable with npx panha-skills"
                >
                  <span class="material-symbols-outlined text-[13px]" aria-hidden="true">terminal</span>cli
                </span>
                <span v-if="!skill.listed" class="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <span class="material-symbols-outlined text-[14px]" aria-hidden="true">link</span>Unlisted: only people with the link can see it
                </span>
              </div>
              <h1 class="hero-in mt-3 text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl" style="--d: 100ms">{{ skill.title }}</h1>
              <p class="hero-in mt-4 max-w-2xl leading-relaxed text-on-surface-variant md:text-lg" style="--d: 160ms">{{ skill.description }}</p>
              <ul v-if="skill.tags.length" class="hero-in mt-5 flex flex-wrap gap-1.5" style="--d: 220ms" aria-label="Tags">
                <li v-for="tag in skill.tags" :key="tag">
                  <NuxtLink :to="`/tags/${slugify(tag)}`" class="chip !bg-background transition-colors hover:!border-primary/40 hover:text-primary">{{ tag }}</NuxtLink>
                </li>
              </ul>
              <dl class="hero-in mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-on-surface-variant" style="--d: 280ms">
                <div class="inline-flex items-center gap-1.5">
                  <dt class="sr-only">Author</dt>
                  <dd class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">person</span>{{ skill.author }}</dd>
                </div>
                <div v-if="skill.updatedAt" class="inline-flex items-center gap-1.5">
                  <dt class="sr-only">Last updated</dt>
                  <dd class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">update</span>Updated <time :datetime="skill.updatedAt">{{ formatDate(skill.updatedAt) }}</time></dd>
                </div>
                <div class="inline-flex items-center gap-1.5">
                  <dt class="sr-only">Reading time</dt>
                  <dd class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">schedule</span>{{ skill.minutes }} min read</dd>
                </div>
                <div class="inline-flex items-center gap-1.5">
                  <dt class="sr-only">Sections</dt>
                  <dd class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">format_list_bulleted</span>{{ skill.sections }} sections</dd>
                </div>
                <div class="inline-flex items-center gap-1.5">
                  <dt class="sr-only">Length</dt>
                  <dd class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">notes</span>{{ skill.words.toLocaleString('en') }} words</dd>
                </div>
              </dl>
            </div>

            <!-- Install -->
            <RegistryInstallPanel class="hero-in" style="--d: 200ms" :skill="skill" />
          </div>
        </div>
      </section>

      <!-- Guide + table of contents -->
      <div class="container-page grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-14 lg:py-16">
        <!-- Opacity-only fade: moving the guide would shift where a #section link lands on load. -->
        <div class="skill-fade min-w-0" style="--d: 240ms">
          <img
            v-if="skill.coverImage"
            :src="skill.coverImage"
            alt=""
            class="mb-10 aspect-video w-full rounded-2xl border border-line object-cover"
            decoding="async"
          />
          <article ref="proseEl" class="skill-prose" @click="onProseClick" v-html="skill.html"></article>

          <!-- Files -->
          <section v-if="skill.files.length > 1" id="files" class="mt-14 scroll-mt-24" aria-labelledby="files-title">
            <h2 id="files-title" class="text-lg font-semibold tracking-tight text-on-surface">Files</h2>
            <p class="mt-1 text-sm text-on-surface-variant">
              Everything <code class="font-mono text-on-surface">npx panha-skills add {{ skill.slug }}</code> puts in the skill's folder.
            </p>
            <ul class="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
              <li v-for="f in skill.files" :key="f.path" class="flex items-center gap-3 bg-background px-4 py-2.5 text-sm">
                <span class="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">{{ f.script ? 'terminal' : f.path.endsWith('.md') ? 'description' : 'draft' }}</span>
                <a v-if="f.url" :href="f.url" target="_blank" rel="noopener" class="min-w-0 truncate font-mono text-[13px] text-on-surface hover:text-primary">{{ f.path }}</a>
                <span v-else class="min-w-0 truncate font-mono text-[13px] text-on-surface">{{ f.path }}</span>
                <span v-if="f.script" class="rounded bg-amber-500/10 px-1.5 py-px text-[11px] font-medium text-amber-700 dark:text-amber-300" title="Installed as a plain file and never run by the CLI. Read it before letting an agent run it.">script: review before running</span>
                <span class="ml-auto shrink-0 tabular-nums text-xs text-on-surface-variant">{{ formatSize(f.size) }}</span>
              </li>
            </ul>
          </section>

          <!-- Changelog -->
          <section v-if="skill.changelog.length" id="changelog" class="mt-14 scroll-mt-24" aria-labelledby="changelog-title">
            <h2 id="changelog-title" class="text-lg font-semibold tracking-tight text-on-surface">Changelog</h2>
            <ol class="mt-5 border-l border-line">
              <li v-for="(entry, i) in shownChangelog" :key="entry.version" class="relative pb-7 pl-6 last:pb-0">
                <span class="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-background" :class="i === 0 ? 'bg-primary' : 'bg-line'" aria-hidden="true"></span>
                <p class="flex flex-wrap items-baseline gap-x-3">
                  <span class="font-mono text-sm font-semibold text-on-surface">v{{ entry.version }}</span>
                  <time v-if="entry.date" :datetime="entry.date" class="text-xs text-on-surface-variant">{{ formatDate(entry.date) }}</time>
                </p>
                <div class="skill-prose changelog-body mt-2 text-sm" v-html="entry.html"></div>
              </li>
            </ol>
            <button v-if="skill.changelog.length > 3 && !allChangelog" type="button" class="btn-secondary mt-6" @click="allChangelog = true">
              Show {{ skill.changelog.length - 3 }} older {{ skill.changelog.length - 3 === 1 ? 'version' : 'versions' }}
            </button>
          </section>
        </div>

        <aside v-if="toc.length" class="skill-fade hidden lg:block" style="--d: 320ms">
          <nav aria-label="On this page" class="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-4">
            <p class="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">On this page</p>
            <div ref="tocList" class="relative mt-3">
              <!-- Slides to the section being read (transform only). -->
              <span
                aria-hidden="true"
                class="toc-marker pointer-events-none absolute -left-px top-0 w-0.5 bg-primary"
                :class="{ 'is-animated': marker.animate }"
                :style="{ transform: `translateY(${marker.top}px) scaleY(${marker.height})`, opacity: marker.visible ? 1 : 0 }"
              ></span>
              <ul class="border-l border-line text-sm">
                <li v-for="h in toc" :key="h.id">
                  <a
                    :href="`#${h.id}`"
                    :data-id="h.id"
                    class="block py-1.5 leading-snug transition-colors [overflow-wrap:anywhere]"
                    :class="[
                      h.level === 3 ? 'pl-7 text-[13px]' : 'pl-4',
                      activeId === h.id ? 'font-medium text-primary' : 'text-on-surface-variant hover:text-on-surface'
                    ]"
                    :aria-current="activeId === h.id ? 'location' : undefined"
                    @click.prevent="goTo(h.id)"
                  >
                    {{ h.text }}
                  </a>
                </li>
              </ul>
            </div>
            <button type="button" class="mt-5 inline-flex items-center gap-1 text-sm text-on-surface-variant transition-colors hover:text-primary" @click="toTop">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_upward</span>
              Back to top
            </button>
          </nav>
        </aside>
      </div>

      <!-- More skills -->
      <section v-if="others.length" class="section-alt py-16">
        <div class="container-page">
          <div v-reveal class="flex items-end justify-between gap-4">
            <h2 class="text-xl font-semibold tracking-tight text-on-surface">{{ skill.related.length ? 'Related skills' : 'More skills' }}</h2>
            <NuxtLink to="/" class="inline-flex items-center gap-1 text-sm font-medium text-primary">
              All skills
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </NuxtLink>
          </div>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AgentSkillCard v-for="(s, i) in others" :key="s.slug" v-reveal="i * 70" v-tilt :skill="s" :href="`/${s.slug}`" show-stats>
              <template #action>
                <RegistryFavoriteButton :slug="s.slug" :label="s.title" compact />
              </template>
            </AgentSkillCard>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { SKILLS_SEO, type SkillDetail } from '#shared/skills'
import { slugify } from '#shared/skillFormat'
import '~/assets/css/skill-prose.css'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { writeClipboard } from '~/composables/useClipboard'

definePageMeta({ layout: 'skills' })

const route = useRoute()
const { skills, load, getSkill } = useAgentSkills()

const slug = computed(() => String(route.params.slug ?? ''))
const skill = ref<SkillDetail | null>(null)
const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
// Table of contents marker (see placeMarker); declared here because fetchSkill() resets it during setup.
const tocList = ref<HTMLElement | null>(null)
const marker = ref({ top: 0, height: 0, visible: false, animate: false })

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const formatSize = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`)
const toc = computed(() => skill.value?.toc ?? [])
// Related skills (same category or tags) from the API; otherwise the first few others.
const others = computed(() => skill.value?.related.length
  ? skill.value.related
  : (skills.value ?? []).filter(s => s.slug !== slug.value).slice(0, 3))
const allChangelog = ref(false)
const shownChangelog = computed(() => (allChangelog.value ? skill.value?.changelog ?? [] : (skill.value?.changelog ?? []).slice(0, 3)))

useHead({
  title: () => (skill.value ? `${skill.value.title} · ${SKILLS_SEO.suffix}` : status.value === 'missing' ? `Skill not found · ${SKILLS_SEO.suffix}` : SKILLS_SEO.suffix),
  meta: [{ name: 'description', content: () => skill.value?.description ?? SKILLS_SEO.description }]
})

let request = 0
const fetchSkill = async () => {
  const id = ++request
  status.value = 'loading'
  skill.value = null
  allChangelog.value = false
  marker.value = { top: 0, height: 0, visible: false, animate: false }
  try {
    const data = await getSkill(slug.value)
    if (id !== request) return
    skill.value = data
    status.value = 'ready'
    await nextTick()
    afterRender()
  } catch (e: any) {
    if (id !== request) return
    status.value = e?.statusCode === 404 || e?.response?.status === 404 ? 'missing' : 'error'
  }
}

watch(slug, () => {
  window.scrollTo({ top: 0 })
  fetchSkill()
})
fetchSkill()
load() // for "More skills"

/* ---------------- Guide body ---------------- */

const proseEl = ref<HTMLElement | null>(null)

const goTo = (id: string) => {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  history.replaceState(history.state, '', `#${id}`)
  activeId.value = id
}

const toTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
  history.replaceState(history.state, '', window.location.pathname)
}

// Heading anchors and the code blocks' Copy buttons live in the v-html, so handle their clicks here.
const onProseClick = async (e: MouseEvent) => {
  const target = e.target as HTMLElement
  const copyBtn = target.closest<HTMLButtonElement>('.code-copy')
  if (copyBtn) {
    const code = copyBtn.closest('.code-block')?.querySelector('code')?.textContent ?? ''
    if (await writeClipboard(code)) {
      copyBtn.textContent = 'Copied'
      copyBtn.classList.add('is-copied')
      setTimeout(() => {
        copyBtn.textContent = 'Copy'
        copyBtn.classList.remove('is-copied')
      }, 1600)
    }
    return
  }
  const link = target.closest<HTMLAnchorElement>('a[href^="#"]')
  if (link) {
    e.preventDefault()
    goTo(decodeURIComponent(link.getAttribute('href')!.slice(1)))
  }
}

/* ---------------- Active heading ---------------- */

const activeId = ref('')
let headings: HTMLElement[] = []

const updateActive = () => {
  let current = headings[0]?.id ?? ''
  for (const h of headings) {
    // html has scroll-padding-top: 80px, so a heading jumped to sits at about 80px.
    if (h.getBoundingClientRect().top <= 130) current = h.id
    else break
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && headings.length) {
    current = headings[headings.length - 1]!.id
  }
  if (activeId.value !== current) activeId.value = current
}

// The table of contents marker: jumps into place the first time, then slides.
const placeMarker = () => {
  const link = [...(tocList.value?.querySelectorAll<HTMLElement>('a[data-id]') ?? [])]
    .find(a => a.dataset.id === activeId.value)
  if (!link || !link.offsetHeight) {
    marker.value = { ...marker.value, visible: false, animate: false }
    return
  }
  marker.value = { top: link.offsetTop, height: link.offsetHeight, visible: true, animate: marker.value.visible }
}

watch(activeId, placeMarker, { flush: 'post' })

let ticking = false
const onScroll = () => {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    updateActive()
  })
}

const afterRender = () => {
  const ids = new Set(toc.value.map(h => h.id))
  headings = [...(proseEl.value?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? [])].filter(h => ids.has(h.id))
  // Opened with a #section in the URL: go there once the guide is on the page.
  const hash = decodeURIComponent(window.location.hash.slice(1))
  if (hash && document.getElementById(hash)) document.getElementById(hash)!.scrollIntoView({ block: 'start' })
  updateActive()
  placeMarker()
}

// Line heights change when the web font arrives or the window is resized (the list is hidden below lg).
const onResize = () => placeMarker()

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })
  document.fonts?.ready.then(() => placeMarker())
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
})
</script>

<style>
/* Guide and contents fade in after the header (delay from --d). */
.skill-fade {
  animation: skillFade 0.6s ease both;
  animation-delay: var(--d, 0ms);
}
@keyframes skillFade {
  from { opacity: 0; }
}

/* Changelog notes use the guide's typography, a size smaller and without the outer margins. */
.changelog-body {
  font-size: 0.875rem;
}
.changelog-body > :first-child {
  margin-top: 0;
}
.changelog-body > :last-child {
  margin-bottom: 0;
}

/* 1px tall, stretched to the active link with scaleY, so the slide only animates transform. */
.toc-marker {
  height: 1px;
  transform-origin: 0 0;
}
.toc-marker.is-animated {
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}
</style>
