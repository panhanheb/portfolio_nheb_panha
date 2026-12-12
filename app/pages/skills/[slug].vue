<template>
  <div>
    <!-- Loading -->
    <div v-if="status === 'loading'" class="container-page pb-16 pt-8 sm:pt-10" aria-busy="true">
      <div class="flex min-h-[2.25rem] items-center border-y border-dashed border-line py-2">
        <p class="font-mono text-[12px] text-on-surface-variant [overflow-wrap:anywhere]">
          $ fetch /api/skills/{{ slug }} <span class="animate-pulse text-on-surface" aria-hidden="true">▍</span>
        </p>
      </div>
      <div class="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12" aria-hidden="true">
        <div>
          <div class="h-3 w-40 animate-pulse bg-fill"></div>
          <div class="mt-5 h-10 w-2/3 animate-pulse bg-fill"></div>
          <div class="mt-5 h-4 w-full max-w-2xl animate-pulse bg-fill"></div>
          <div class="mt-2.5 h-4 w-1/2 max-w-xl animate-pulse bg-fill"></div>
          <div class="mt-8 h-14 max-w-lg border border-line"></div>
        </div>
        <div class="bracketed h-[26rem] border border-line bg-card">
          <div class="h-11 border-b border-line"></div>
          <div class="m-4 h-9 animate-pulse bg-fill"></div>
          <div class="mx-4 h-16 animate-pulse bg-fill"></div>
        </div>
      </div>
    </div>

    <!-- Not found / error -->
    <section v-else-if="status !== 'ready' || !skill" class="hero-in container-page py-16 sm:py-24">
      <div class="bracketed mx-auto max-w-2xl border border-line bg-card">
        <div class="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5">
          <span class="docs-label shrink-0 whitespace-nowrap">// {{ status === 'missing' ? 'error 404' : 'error' }}</span>
          <span class="docs-label truncate">skills / {{ slug }}</span>
        </div>
        <div class="flex flex-col items-center px-6 py-14 text-center">
          <p class="font-mono text-[13px] text-on-surface-variant [overflow-wrap:anywhere]">
            $ fetch /api/skills/{{ slug }}
            <span v-if="status === 'missing'" class="text-on-surface">→ 404 not found</span>
            <span v-else class="text-red-600 dark:text-red-400">× failed</span>
          </p>
          <h1 class="mt-4 text-3xl font-semibold tracking-tight text-on-surface">
            {{ status === 'missing' ? 'Skill not found' : 'This skill could not be loaded' }}
          </h1>
          <p class="mt-2 text-on-surface-variant">
            {{ status === 'missing' ? 'It may have been renamed or removed.' : 'Check your connection and try again.' }}
          </p>
          <div class="mt-7 flex flex-wrap justify-center gap-3">
            <button v-if="status === 'error'" type="button" class="btn-secondary" @click="fetchSkill">Try again</button>
            <NuxtLink to="/" class="btn-primary">Browse all skills <span aria-hidden="true">→</span></NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <template v-else>
      <div class="relative">
        <DocsRuler class="left-0 hidden md:block" />
        <DocsRuler side="right" class="right-0 hidden md:block" />

        <!-- Header -->
        <section class="border-b border-line">
          <div class="container-page pb-12 pt-8 sm:pb-14 sm:pt-10">
            <!-- skills / slug · 4 min read · rev · edit -->
            <div class="hero-in flex flex-wrap items-center gap-x-5 gap-y-1 border-y border-dashed border-line py-2" style="--d: 0ms">
              <nav aria-label="Breadcrumb" class="min-w-0">
                <ol class="docs-label flex flex-wrap items-center gap-1.5">
                  <li><NuxtLink to="/" class="transition-colors hover:text-on-surface">skills</NuxtLink></li>
                  <li aria-hidden="true">/</li>
                  <li aria-current="page" class="text-on-surface [overflow-wrap:anywhere]">{{ skill.slug }}</li>
                </ol>
              </nav>
              <p class="docs-label flex flex-wrap items-center gap-x-4 gap-y-1 sm:ml-auto">
                <span>{{ skill.minutes }} min read</span>
                <span v-if="rev">rev <time :datetime="skill.updatedAt!">{{ rev }}</time></span>
                <a v-if="editUrl" :href="editUrl" target="_blank" rel="noopener" class="transition-colors hover:text-on-surface">
                  edit<span class="sr-only"> SKILL.md on GitHub</span> <span aria-hidden="true">↗</span>
                </a>
              </p>
            </div>

            <div class="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
              <div class="min-w-0">
                <p class="hero-in docs-label flex flex-wrap items-center gap-x-2.5 gap-y-1.5" style="--d: 60ms">
                  <span>// skill · <span class="normal-case">v{{ skill.version }}</span></span>
                  <span
                    v-if="skill.installable"
                    class="border border-line px-1.5 leading-[18px] text-on-surface"
                    title="In the GitHub repository: installable with npx panha-skills"
                  >cli</span>
                  <template v-if="!skill.listed">
                    <span class="border border-amber-500/40 px-1.5 leading-[18px] text-amber-700 dark:text-amber-300">unlisted</span>
                    <span class="normal-case tracking-normal">only people with the link can see it</span>
                  </template>
                </p>
                <h1 class="hero-in mt-4 text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]" style="--d: 100ms">{{ skill.title }}</h1>
                <p class="hero-in mt-4 max-w-2xl leading-relaxed text-on-surface-variant md:text-lg" style="--d: 160ms">{{ skill.description }}</p>
                <RegistryReadout class="hero-in mt-7" style="--d: 220ms" :items="readouts" />
                <ul v-if="skill.tags.length" class="hero-in mt-5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-on-surface-variant" style="--d: 260ms" aria-label="Tags">
                  <li v-for="tag in skill.tags" :key="tag">#{{ tag }}</li>
                </ul>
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
            <p class="docs-label mb-8 flex items-center gap-3">
              <span>// guide</span>
              <span class="h-px flex-1 bg-line" aria-hidden="true"></span>
              <span class="normal-case">SKILL.md</span>
            </p>
            <img
              v-if="skill.coverImage"
              :src="skill.coverImage"
              alt=""
              class="mb-10 aspect-video w-full border border-line object-cover"
              decoding="async"
            />
            <article ref="proseEl" class="skill-prose" @click="onProseClick" v-html="skill.html"></article>

            <!-- Files -->
            <section v-if="skill.files.length > 1" id="files" class="bracketed mt-16 scroll-mt-24 border border-line bg-card" aria-labelledby="files-title">
              <div class="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5">
                <h2 id="files-title" class="docs-label"><span aria-hidden="true">// </span>files</h2>
                <span class="docs-label tabular-nums">{{ skill.files.length }} files · {{ formatSize(totalSize) }}</span>
              </div>
              <p class="border-b border-line px-4 py-3 text-sm text-on-surface-variant">
                Everything <code class="border border-line bg-surface px-1.5 py-px font-mono text-[12px] text-on-surface [overflow-wrap:anywhere]">npx panha-skills add {{ skill.slug }}</code> puts in the skill's folder.
              </p>
              <ul>
                <li v-for="(f, i) in skill.files" :key="f.path" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-2.5 last:border-b-0">
                  <span class="docs-label w-5 shrink-0 tabular-nums" aria-hidden="true">{{ pad(i + 1) }}</span>
                  <a v-if="f.url" :href="f.url" target="_blank" rel="noopener" class="min-w-0 truncate font-mono text-[13px] text-on-surface underline decoration-on-surface/0 underline-offset-4 transition-colors hover:decoration-on-surface/60">{{ f.path }}</a>
                  <span v-else class="min-w-0 truncate font-mono text-[13px] text-on-surface">{{ f.path }}</span>
                  <template v-if="f.script">
                    <span
                      class="border border-amber-500/40 px-1.5 font-mono text-[10.5px] font-medium uppercase leading-[18px] tracking-[0.1em] text-amber-700 dark:text-amber-300"
                      title="Installed as a plain file and never run by the CLI. Read it before letting an agent run it."
                    >script</span>
                    <span class="font-mono text-[11px] text-on-surface-variant">review before running</span>
                  </template>
                  <span class="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-on-surface-variant">{{ formatSize(f.size) }}</span>
                </li>
              </ul>
            </section>

            <!-- Changelog: one line per version, like git log -->
            <section v-if="skill.changelog.length" id="changelog" class="bracketed mt-10 scroll-mt-24 border border-line bg-card" aria-labelledby="changelog-title">
              <div class="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5">
                <h2 id="changelog-title" class="docs-label"><span aria-hidden="true">// </span>changelog</h2>
                <span class="docs-label tabular-nums">{{ skill.changelog.length }} {{ skill.changelog.length === 1 ? 'version' : 'versions' }}</span>
              </div>
              <ol>
                <li v-for="(entry, i) in shownChangelog" :key="entry.version" class="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 border-b border-line px-4 py-4 last:border-b-0">
                  <!-- The graph: a square node per version on one line; the newest is filled. -->
                  <span v-if="shownChangelog.length > 1" class="absolute left-[calc(1rem+4.5px)] w-px bg-line" :style="graphLine(i)" aria-hidden="true"></span>
                  <span class="relative mt-[0.4rem] h-2.5 w-2.5 border" :class="i === 0 ? 'border-primary bg-primary' : 'border-on-surface-variant/60 bg-card'" aria-hidden="true"></span>
                  <div class="min-w-0">
                    <p class="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span class="border border-line bg-surface px-1.5 font-mono text-[12px] font-medium leading-5 text-on-surface">v{{ entry.version }}</span>
                      <time v-if="entry.date" :datetime="entry.date" class="font-mono text-[12px] tabular-nums text-on-surface-variant">{{ isoDate(entry.date) }}</time>
                      <span v-if="i === 0" class="docs-label">latest</span>
                    </p>
                    <div class="skill-prose changelog-body mt-2 text-sm" v-html="entry.html"></div>
                  </div>
                </li>
              </ol>
              <div v-if="skill.changelog.length > 3 && !allChangelog" class="border-t border-line px-4 py-2.5">
                <button type="button" class="docs-label transition-colors hover:text-on-surface" @click="allChangelog = true">
                  Show {{ skill.changelog.length - 3 }} older {{ skill.changelog.length - 3 === 1 ? 'version' : 'versions' }} ↓
                </button>
              </div>
            </section>
          </div>

          <aside v-if="toc.length" class="skill-fade hidden lg:block" style="--d: 320ms">
            <nav aria-label="On this page" class="bracketed !sticky top-[5.5rem] border border-line bg-card">
              <div class="flex items-center justify-between border-b border-line px-3 py-2">
                <p class="docs-label"><span aria-hidden="true">// </span>on this page</p>
                <span class="docs-label tabular-nums !text-on-surface">{{ Math.round(progress) }}%</span>
              </div>
              <!-- Read progress -->
              <div class="h-px bg-line" role="progressbar" aria-label="Read progress" :aria-valuenow="Math.round(progress)" aria-valuemin="0" aria-valuemax="100">
                <div class="h-full origin-left bg-primary" :style="{ transform: `scaleX(${progress / 100})` }"></div>
              </div>
              <div ref="tocList" class="relative isolate max-h-[calc(100vh-12rem)] overflow-y-auto py-2">
                <!-- Slides to the section being read (transform only): a fill with a 2px emerald edge. -->
                <span
                  aria-hidden="true"
                  class="toc-marker pointer-events-none absolute inset-x-0 top-0 -z-10 border-l-2 border-primary bg-fill"
                  :class="{ 'is-animated': marker.animate }"
                  :style="{ transform: `translateY(${marker.top}px) scaleY(${marker.height})`, opacity: marker.visible ? 1 : 0 }"
                ></span>
                <ul class="text-[13px]">
                  <li v-for="h in tocItems" :key="h.id">
                    <a
                      :href="`#${h.id}`"
                      :data-id="h.id"
                      class="flex items-baseline gap-2.5 py-1 pr-3 leading-snug transition-colors [overflow-wrap:anywhere]"
                      :class="[
                        h.level === 3 ? 'pl-[2.6rem]' : 'pl-3',
                        activeId === h.id ? 'font-medium text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
                      ]"
                      :aria-current="activeId === h.id ? 'location' : undefined"
                      @click.prevent="goTo(h.id)"
                    >
                      <span v-if="h.number" class="w-5 shrink-0 font-mono text-[10.5px] tabular-nums" :class="activeId === h.id ? 'text-primary' : 'text-on-surface-variant/60'">{{ h.number }}</span>
                      <span class="min-w-0">{{ h.text }}</span>
                    </a>
                  </li>
                </ul>
              </div>
              <div class="border-t border-line px-3 py-2">
                <button type="button" class="docs-label transition-colors hover:text-on-surface" @click="toTop">back to top ↑</button>
              </div>
            </nav>
          </aside>
        </div>
      </div>

      <!-- Related / more skills -->
      <section v-if="others.length" class="relative border-t border-line bg-surface py-16 md:py-20">
        <DocsRuler class="left-0 hidden md:block" />
        <DocsRuler side="right" class="right-0 hidden md:block" />
        <div class="container-page">
          <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <RegistryHeading
              :label="skill.related.length ? 'related' : 'more skills'"
              :title="skill.related.length ? 'Related skills' : 'More skills'"
              :lead="skill.related.length ? 'Skills that share a category or tags with this one.' : 'Other guides from the library.'"
            />
            <NuxtLink to="/" class="font-mono text-[12px] text-on-surface transition-colors hover:text-on-surface-variant">all skills →</NuxtLink>
          </div>
          <div class="bracketed mt-8 border border-line bg-card">
            <div class="overflow-clip">
              <div class="sk-cells sm:grid-cols-2 lg:grid-cols-3">
                <RegistrySkillCell
                  v-for="(s, i) in others"
                  :key="s.slug"
                  v-reveal="i * 60"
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
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { SKILLS_SEO, type SkillDetail } from '#shared/skills'
import '~/assets/css/skill-prose.css'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { writeClipboard } from '~/composables/useClipboard'
import type { ReadoutItem } from '~/components/registry/Readout.vue'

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
/** "2026-12-11" */
const isoDate = (iso: string) => iso.slice(0, 10)
const pad = (n: number) => String(n).padStart(2, '0')

const toc = computed(() => skill.value?.toc ?? [])
/** h2s numbered 01, 02... like the headings in the guide (assets/css/skill-prose.css). */
const tocItems = computed(() => {
  let n = 0
  return toc.value.map(h => ({ ...h, number: h.level === 2 ? pad(++n) : '' }))
})
// Related skills (same category or tags) from the API; otherwise the first few others.
const others = computed(() => skill.value?.related.length
  ? skill.value.related
  : (skills.value ?? []).filter(s => s.slug !== slug.value).slice(0, 3))
const allChangelog = ref(false)
const shownChangelog = computed(() => (allChangelog.value ? skill.value?.changelog ?? [] : (skill.value?.changelog ?? []).slice(0, 3)))

/** The changelog graph's line: from the first node down, through the middle rows, up to the last node. */
const NODE_Y = '27px'
const graphLine = (i: number) => {
  if (i === 0) return { top: NODE_Y, bottom: '0' }
  if (i === shownChangelog.value.length - 1) return { top: '0', height: NODE_Y }
  return { top: '0', bottom: '0' }
}

/* ---------------- Header ---------------- */

const rev = computed(() => (skill.value?.updatedAt ? isoDate(skill.value.updatedAt) : ''))
// "edit ↗": SKILL.md on GitHub, else the skill's folder there.
const editUrl = computed(() => skill.value?.files.find(f => f.path === 'SKILL.md')?.url ?? skill.value?.repoUrl ?? null)
const totalSize = computed(() => (skill.value?.files ?? []).reduce((sum, f) => sum + f.size, 0))
const readouts = computed<ReadoutItem[]>(() => {
  const s = skill.value
  if (!s) return []
  return [
    { label: 'author', value: s.author },
    ...(s.updatedAt ? [{ label: 'updated', value: formatDate(s.updatedAt) }] : []),
    { label: 'read', value: `${s.minutes} min` },
    { label: 'sections', value: s.sections },
    { label: 'words', value: s.words.toLocaleString('en') },
  ]
})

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
  progress.value = 0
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

// Heading anchors and the code blocks' copy cells live in the v-html, so handle their clicks here.
const onProseClick = async (e: MouseEvent) => {
  const target = e.target as HTMLElement
  const copyBtn = target.closest<HTMLButtonElement>('.code-copy')
  if (copyBtn) {
    const code = copyBtn.closest('.code-block')?.querySelector('code')?.textContent ?? ''
    if (await writeClipboard(code)) {
      copyBtn.textContent = 'OK'
      copyBtn.setAttribute('aria-label', 'Copied')
      copyBtn.classList.add('is-copied')
      setTimeout(() => {
        copyBtn.textContent = 'Copy'
        copyBtn.setAttribute('aria-label', 'Copy code')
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

/* ---------------- Active heading, read progress ---------------- */

const activeId = ref('')
const progress = ref(0)
let headings: HTMLElement[] = []

const updateActive = () => {
  let current = headings[0]?.id ?? ''
  for (const h of headings) {
    // html has scroll-padding-top: 5.5rem, so a heading jumped to sits at about 88px.
    if (h.getBoundingClientRect().top <= 130) current = h.id
    else break
  }
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
  if (atEnd && headings.length) current = headings[headings.length - 1]!.id
  if (activeId.value !== current) activeId.value = current

  // How much of the guide has scrolled past the bottom of the screen.
  const rect = proseEl.value?.getBoundingClientRect()
  if (rect) {
    const read = rect.height > 0 ? (window.innerHeight - rect.top) / rect.height : 0
    progress.value = atEnd ? 100 : Math.min(100, Math.max(0, read * 100))
  }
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

watch(slug, () => {
  window.scrollTo({ top: 0 })
  fetchSkill()
})
fetchSkill()
load() // for "More skills"

// Line heights change when the web font arrives or the window is resized (the list is hidden below lg).
const onResize = () => {
  placeMarker()
  onScroll()
}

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
.skill-prose.changelog-body ul,
.skill-prose.changelog-body ol {
  margin-top: 0.25rem;
  margin-bottom: 0.25rem;
}

/* 1px tall, stretched to the active link with scaleY, so the slide only animates transform. */
.toc-marker {
  height: 1px;
  transform-origin: 0 0;
}
.toc-marker.is-animated {
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}
@media (prefers-reduced-motion: reduce) {
  .skill-fade { animation: none; }
  .toc-marker.is-animated { transition: none; }
}
</style>
