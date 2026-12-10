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

            <!-- Use this skill -->
            <aside class="hero-in card p-5 shadow-sm" style="--d: 200ms" aria-labelledby="use-skill">
              <h2 id="use-skill" class="text-sm font-semibold text-on-surface">Use this skill</h2>
              <div class="mt-4 grid gap-2.5">
                <button type="button" class="btn-primary w-full" @click="copyFile">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ copied === 'file' ? 'check' : 'content_copy' }}</span>
                  {{ copied === 'file' ? 'Copied' : 'Copy SKILL.md' }}
                </button>
                <a :href="downloadHref" download="SKILL.md" class="btn-secondary w-full">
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
            <h2 class="text-xl font-semibold tracking-tight text-on-surface">More skills</h2>
            <NuxtLink to="/" class="inline-flex items-center gap-1 text-sm font-medium text-primary">
              All skills
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </NuxtLink>
          </div>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AgentSkillCard v-for="(s, i) in others" :key="s.slug" v-reveal="i * 70" v-tilt :skill="s" :href="`/${s.slug}`" />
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

definePageMeta({ layout: 'skills' })

const route = useRoute()
const { skills, load, getSkill, markdownUrl, downloadUrl } = useAgentSkills()

const slug = computed(() => String(route.params.slug ?? ''))
const skill = ref<SkillDetail | null>(null)
const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const fileText = ref<string | null>(null)
// Table of contents marker (see placeMarker); declared here because fetchSkill() resets it during setup.
const tocList = ref<HTMLElement | null>(null)
const marker = ref({ top: 0, height: 0, visible: false, animate: false })

const fileUrl = computed(() => markdownUrl(slug.value))
const downloadHref = computed(() => downloadUrl(slug.value))
const installCommand = computed(() =>
  `curl --create-dirs -fsSL ${window.location.origin}${downloadHref.value} -o .claude/skills/${slug.value}/SKILL.md`
)
const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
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
  marker.value = { top: 0, height: 0, visible: false, animate: false }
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
  clearTimeout(copiedTimer)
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

/* 1px tall, stretched to the active link with scaleY, so the slide only animates transform. */
.toc-marker {
  height: 1px;
  transform-origin: 0 0;
}
.toc-marker.is-animated {
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}
</style>
