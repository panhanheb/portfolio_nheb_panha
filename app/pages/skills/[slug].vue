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
    <section v-else-if="status !== 'ready' || !skill" class="container-page flex flex-col items-center py-28 text-center">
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
      <section class="border-b border-line bg-surface">
        <div class="container-page py-10 sm:py-14">
          <nav aria-label="Breadcrumb">
            <ol class="flex flex-wrap items-center gap-1 text-sm text-on-surface-variant">
              <li><NuxtLink to="/" class="transition-colors hover:text-primary">Skills</NuxtLink></li>
              <li aria-hidden="true" class="material-symbols-outlined text-[16px]">chevron_right</li>
              <li>{{ skill.category }}</li>
              <li aria-hidden="true" class="material-symbols-outlined text-[16px]">chevron_right</li>
              <li aria-current="page" class="font-medium text-on-surface">{{ skill.title }}</li>
            </ol>
          </nav>

          <div class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-12">
            <div>
              <span class="eyebrow">{{ skill.category }}</span>
              <h1 class="mt-3 text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl">{{ skill.title }}</h1>
              <p class="mt-4 max-w-2xl leading-relaxed text-on-surface-variant md:text-lg">{{ skill.description }}</p>
              <ul v-if="skill.tags.length" class="mt-5 flex flex-wrap gap-1.5" aria-label="Tags">
                <li v-for="tag in skill.tags" :key="tag" class="chip !bg-background">{{ tag }}</li>
              </ul>
              <dl class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-on-surface-variant">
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

            <!-- Use this skill -->
            <aside class="card p-5 shadow-sm" aria-labelledby="use-skill">
              <h2 id="use-skill" class="text-sm font-semibold text-on-surface">Use this skill</h2>
              <div class="mt-4 grid gap-2.5">
                <button type="button" class="btn-primary w-full" @click="copyFile">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ copied === 'file' ? 'check' : 'content_copy' }}</span>
                  {{ copied === 'file' ? 'Copied' : 'Copy SKILL.md' }}
                </button>
                <a :href="fileUrl" download="SKILL.md" class="btn-secondary w-full">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
                  Download
                </a>
              </div>

              <p class="mt-5 text-xs font-medium text-on-surface-variant">Or install it for Claude Code (run in your project)</p>
              <div class="relative mt-2 rounded-lg bg-zinc-950 ring-1 ring-white/10">
                <pre class="whitespace-pre-wrap p-3 pr-11 [overflow-wrap:anywhere] font-mono text-[11.5px] leading-relaxed text-zinc-200"><code>{{ installCommand }}</code></pre>
                <button
                  type="button"
                  class="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
                  :aria-label="copied === 'command' ? 'Copied' : 'Copy command'"
                  @click="copyText(installCommand, 'command')"
                >
                  <span class="material-symbols-outlined text-[17px]" aria-hidden="true">{{ copied === 'command' ? 'check' : 'content_copy' }}</span>
                </button>
              </div>
              <p class="mt-3 text-xs leading-relaxed text-on-surface-variant">
                Codex, Cursor or VS Code: put the same file in that agent's skills folder, or paste it into the chat.
              </p>
              <p class="sr-only" aria-live="polite">{{ copied ? 'Copied to the clipboard' : '' }}</p>
            </aside>
          </div>
        </div>
      </section>

      <!-- Guide + table of contents -->
      <div class="container-page grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-14 lg:py-16">
        <article ref="proseEl" class="skill-prose min-w-0" @click="onProseClick" v-html="skill.html"></article>

        <aside v-if="toc.length" class="hidden lg:block">
          <nav aria-label="On this page" class="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-4">
            <p class="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">On this page</p>
            <ul class="mt-3 border-l border-line text-sm">
              <li v-for="h in toc" :key="h.id">
                <a
                  :href="`#${h.id}`"
                  class="-ml-px block border-l py-1.5 leading-snug transition-colors [overflow-wrap:anywhere]"
                  :class="[
                    h.level === 3 ? 'pl-7 text-[13px]' : 'pl-4',
                    activeId === h.id ? 'border-primary font-medium text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  ]"
                  :aria-current="activeId === h.id ? 'location' : undefined"
                  @click.prevent="goTo(h.id)"
                >
                  {{ h.text }}
                </a>
              </li>
            </ul>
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
          <div class="flex items-end justify-between gap-4">
            <h2 class="text-xl font-semibold tracking-tight text-on-surface">More skills</h2>
            <NuxtLink to="/" class="inline-flex items-center gap-1 text-sm font-medium text-primary">
              All skills
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </NuxtLink>
          </div>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AgentSkillCard v-for="s in others" :key="s.slug" :skill="s" :href="`/${s.slug}`" />
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { SKILLS_SEO, type SkillDetail } from '#shared/skills'
import { useAgentSkills } from '~/composables/useAgentSkills'

definePageMeta({ layout: 'skills' })

const route = useRoute()
const { skills, load, getSkill, markdownUrl } = useAgentSkills()

const slug = computed(() => String(route.params.slug ?? ''))
const skill = ref<SkillDetail | null>(null)
const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const fileText = ref<string | null>(null)

const fileUrl = computed(() => markdownUrl(slug.value))
const installCommand = computed(() =>
  `curl --create-dirs -fsSL ${window.location.origin}${fileUrl.value} -o .claude/skills/${slug.value}/SKILL.md`
)
const toc = computed(() => skill.value?.toc ?? [])
const others = computed(() => (skills.value ?? []).filter(s => s.slug !== slug.value).slice(0, 3))

useHead({
  title: () => (skill.value ? `${skill.value.title} · ${SKILLS_SEO.suffix}` : status.value === 'missing' ? `Skill not found · ${SKILLS_SEO.suffix}` : SKILLS_SEO.suffix),
  meta: [{ name: 'description', content: () => skill.value?.description ?? SKILLS_SEO.description }]
})

let request = 0
const fetchSkill = async () => {
  const id = ++request
  status.value = 'loading'
  skill.value = null
  fileText.value = null
  try {
    const data = await getSkill(slug.value)
    if (id !== request) return
    skill.value = data
    status.value = 'ready'
    // Fetch the file now, so "Copy SKILL.md" can copy straight away (some browsers only allow
    // clipboard writes right inside the click).
    $fetch<string>(fileUrl.value, { responseType: 'text' })
      .then(text => { if (id === request) fileText.value = text })
      .catch(() => {})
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

/* ---------------- Copying ---------------- */

const copied = ref<'file' | 'command' | 'code' | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
const flash = (what: 'file' | 'command' | 'code') => {
  copied.value = what
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copied.value = null }, 1800)
}

const writeClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older browsers / non-secure contexts.
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

const copyText = async (text: string, what: 'command' | 'code') => {
  if (await writeClipboard(text)) flash(what)
}

const copyFile = async () => {
  const text = fileText.value ?? (await $fetch<string>(fileUrl.value, { responseType: 'text' }).catch(() => null))
  if (text && (await writeClipboard(text))) flash('file')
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
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  clearTimeout(copiedTimer)
})
</script>

<style>
/* The rendered SKILL.md (server/utils/markdown.ts). Not scoped: it styles v-html content. */
.skill-prose {
  @apply text-[15.5px] leading-[1.75] text-on-surface-variant;
}
.skill-prose > :first-child {
  margin-top: 0;
}
.skill-prose h2,
.skill-prose h3,
.skill-prose h4 {
  @apply relative font-semibold tracking-tight text-on-surface;
}
.skill-prose h2 {
  @apply mb-4 mt-14 border-t border-line pt-10 text-2xl;
}
.skill-prose > h2:first-child {
  @apply border-t-0 pt-0;
}
.skill-prose h3 {
  @apply mb-3 mt-9 text-lg;
}
.skill-prose h4 {
  @apply mb-2 mt-7 text-base;
}
.skill-prose .heading-anchor {
  @apply absolute -left-6 hidden font-normal text-on-surface-variant/0 no-underline transition-colors lg:inline;
}
.skill-prose h2 .heading-anchor {
  top: 2.5rem;
}
.skill-prose > h2:first-child .heading-anchor {
  top: 0;
}
.skill-prose h2:hover .heading-anchor,
.skill-prose h3:hover .heading-anchor,
.skill-prose h4:hover .heading-anchor {
  @apply text-primary;
}
.skill-prose p {
  @apply my-4;
}
.skill-prose strong {
  @apply font-semibold text-on-surface;
}
.skill-prose a {
  @apply font-medium text-primary underline decoration-primary/30 underline-offset-[3px] transition-colors hover:decoration-primary;
}
.skill-prose .repo-path {
  @apply font-medium text-on-surface;
}
.skill-prose ul,
.skill-prose ol {
  @apply my-4 space-y-1.5 pl-6;
}
.skill-prose ul {
  list-style: disc;
}
.skill-prose ol {
  list-style: decimal;
}
.skill-prose li > ul,
.skill-prose li > ol {
  @apply my-1.5;
}
.skill-prose li::marker {
  color: rgb(var(--muted-rgb) / 0.7);
}
.skill-prose li.task {
  @apply -ml-6 list-none;
}
.skill-prose li.task input {
  @apply mr-1.5 h-4 w-4 translate-y-[2px] rounded border-line accent-primary;
}
.skill-prose hr {
  @apply my-10 border-line;
}
.skill-prose :not(pre) > code {
  @apply rounded-md bg-surface px-1.5 py-0.5 font-mono text-[0.85em] text-on-surface ring-1 ring-line;
  overflow-wrap: anywhere;
}
.skill-prose .code-block {
  @apply my-6 overflow-hidden rounded-xl bg-zinc-950 ring-1 ring-line dark:ring-white/10;
}
.skill-prose .code-head {
  @apply flex items-center justify-between border-b border-white/10 py-1.5 pl-4 pr-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500;
}
.skill-prose .code-copy {
  @apply rounded-md px-2.5 py-1 font-sans text-xs normal-case tracking-normal text-zinc-400 transition-colors hover:bg-white/10 hover:text-white;
}
.skill-prose .code-copy.is-copied {
  @apply text-emerald-400;
}
.skill-prose pre {
  @apply overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-zinc-200;
  tab-size: 2;
}
.skill-prose .table-wrap {
  @apply my-6 overflow-x-auto rounded-xl border border-line;
}
.skill-prose table {
  @apply w-full border-collapse text-left text-sm;
}
.skill-prose th {
  @apply whitespace-nowrap border-b border-line bg-surface px-4 py-2.5 font-semibold text-on-surface;
}
.skill-prose td {
  @apply border-b border-line px-4 py-2.5 align-top;
}
.skill-prose tbody tr:last-child td {
  @apply border-b-0;
}
</style>
