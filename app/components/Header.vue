<template>
  <header
    class="fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-300"
    :class="scrolled || isMenuOpen
      ? 'border-b border-line bg-background/85 backdrop-blur-md'
      : 'border-b border-transparent bg-transparent'"
  >
    <nav class="container-page flex h-16 items-center justify-between" aria-label="Main">
      <!-- Logo -->
      <a :href="`${base}#hero`" class="flex shrink-0 items-center gap-2.5" @click="(e) => scrollToSection(e, '#hero')">
        <img src="/logo_test.png" alt="" class="h-8 w-8 rounded-lg bg-zinc-900 object-contain p-1 ring-1 ring-line" />
        <span class="whitespace-nowrap text-[15px] font-semibold tracking-tight text-on-surface">{{ siteContent.profile.name }}</span>
      </a>

      <!-- Desktop links. The bar is capped at max-w-page (72rem) at every desktop width, so the
           spacing stays the same on wider screens: there is no extra room to spend on it. -->
      <ul class="hidden items-center gap-0.5 xl:flex">
        <li v-for="link in navLinks" :key="link.href">
          <a
            :href="link.url"
            class="whitespace-nowrap rounded-md px-2 py-2 text-sm font-medium transition-colors"
            :class="isCurrent(link) ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
            :aria-current="isCurrent(link) ? 'true' : undefined"
            @click="(e) => scrollToSection(e, link.href)"
          >
            {{ link.name }}
          </a>
        </li>
        <!-- The other sites, each on its own subdomain (doc.example.com, skill.example.com). -->
        <li ref="resourcesEl" class="relative ml-1" @focusout="onResourcesFocusOut">
          <button
            ref="resourcesButton"
            type="button"
            class="flex items-center gap-0.5 whitespace-nowrap rounded-md py-2 pl-2 pr-1 text-sm font-medium transition-colors"
            :class="onDocs
              ? 'bg-primary !pl-3 text-white shadow-sm shadow-primary/30 dark:text-zinc-950'
              : resourcesOpen ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
            :aria-expanded="resourcesOpen"
            aria-controls="resources-menu"
            @click="resourcesOpen = !resourcesOpen"
          >
            {{ onDocs ? t('nav.docs') : t('nav.resources') }}
            <span class="material-symbols-outlined text-[18px] transition-transform duration-200" :class="{ 'rotate-180': resourcesOpen }" aria-hidden="true">expand_more</span>
          </button>
          <Transition name="pop">
            <div
              v-show="resourcesOpen"
              id="resources-menu"
              class="absolute right-0 top-full mt-2 w-[19rem] origin-top-right rounded-2xl border border-line bg-background p-1.5 shadow-xl shadow-black/10 dark:shadow-black/40"
            >
              <a
                v-for="r in resources"
                :key="r.key"
                :href="r.url"
                class="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface focus-visible:bg-surface"
                :aria-current="r.current ? 'page' : undefined"
                @click="(e) => onResourceClick(e, r)"
              >
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  :class="r.current ? 'bg-primary text-white dark:text-zinc-950' : 'bg-primary/10 text-primary'"
                >
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ r.icon }}</span>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-1 text-sm font-semibold text-on-surface">
                    {{ r.name }}
                    <span v-if="!r.current" class="material-symbols-outlined text-[14px] text-on-surface-variant" aria-hidden="true">arrow_outward</span>
                  </span>
                  <span class="block text-xs text-on-surface-variant">{{ r.hint }}</span>
                </span>
                <span v-if="r.current" class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">check</span>
              </a>
            </div>
          </Transition>
        </li>
      </ul>

      <!-- Actions -->
      <div class="flex shrink-0 items-center gap-2">
        <!-- Language: EN / ខ្មែរ (the docs site is English only) -->
        <a
          v-if="!onDocs"
          :href="otherLocaleUrl"
          :hreflang="otherLocale"
          :lang="otherLocale"
          class="flex h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 text-sm font-medium text-on-surface-variant transition-colors hover:border-primary/40 hover:text-on-surface"
          :aria-label="locale === 'en' ? 'Switch to Khmer' : 'ប្តូរទៅភាសាអង់គ្លេស'"
          :title="locale === 'en' ? 'ភាសាខ្មែរ' : 'English'"
          @click.prevent="switchLocale(otherLocale)"
        >
          <span class="material-symbols-outlined text-[18px]">translate</span>
          <span :class="{ 'font-khmer': locale === 'en' }">{{ locale === 'en' ? 'ខ្មែរ' : 'EN' }}</span>
        </a>

        <button
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-on-surface-variant transition-colors hover:text-on-surface"
          :aria-label="isDark ? t('nav.themeLight') : t('nav.themeDark')"
          @click="toggleDark"
        >
          <span class="material-symbols-outlined text-[20px]">{{ isDark ? 'light_mode' : 'dark_mode' }}</span>
        </button>

        <a :href="`${base}#contact`" class="btn-primary hidden whitespace-nowrap !px-4 !py-2 sm:inline-flex" @click="(e) => scrollToSection(e, '#contact')">
          {{ t('nav.contactMe') }}
        </a>

        <button
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-on-surface xl:hidden"
          :aria-expanded="isMenuOpen"
          aria-controls="mobile-menu"
          :aria-label="t('nav.menu')"
          @click="isMenuOpen = !isMenuOpen"
        >
          <span class="material-symbols-outlined text-[20px]">{{ isMenuOpen ? 'close' : 'menu' }}</span>
        </button>
      </div>
    </nav>

    <!-- Mobile menu -->
    <Transition name="drawer">
      <div v-show="isMenuOpen" id="mobile-menu" class="border-t border-line bg-background xl:hidden">
        <ul class="container-page flex flex-col py-3">
          <li v-for="link in navLinks" :key="link.href">
            <a
              :href="link.url"
              class="block rounded-md px-2 py-3 text-base font-medium"
              :class="isCurrent(link) ? 'text-primary' : 'text-on-surface'"
              @click="(e) => scrollToSection(e, link.href)"
            >
              {{ link.name }}
            </a>
          </li>
          <li class="mt-2 border-t border-line pt-3">
            <p class="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{{ t('nav.resources') }}</p>
            <ul>
              <li v-for="r in resources" :key="r.key">
                <a
                  :href="r.url"
                  class="flex items-center gap-3 rounded-md px-2 py-2.5"
                  :aria-current="r.current ? 'page' : undefined"
                  @click="(e) => onResourceClick(e, r)"
                >
                  <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">{{ r.icon }}</span>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-1 text-base font-medium" :class="r.current ? 'text-primary' : 'text-on-surface'">
                      {{ r.name }}
                      <span v-if="!r.current" class="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">arrow_outward</span>
                    </span>
                    <span class="block text-xs text-on-surface-variant">{{ r.hint }}</span>
                  </span>
                </a>
              </li>
            </ul>
          </li>
          <li class="pt-2">
            <a :href="`${base}#contact`" class="btn-primary w-full" @click="(e) => scrollToSection(e, '#contact')">{{ t('nav.contactMe') }}</a>
          </li>
        </ul>
      </div>
    </Transition>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'
import { useAgentSkills } from '~/composables/useAgentSkills'
import { useDocs } from '~/composables/useDocs'

/**
 * The portfolio's bar. The docs site (layouts/docs.vue, doc.example.com) shows it too, with
 * "Docs" current and the other links pointing back to the portfolio's sections.
 */
const props = withDefaults(defineProps<{ site?: 'portfolio' | 'docs' }>(), { site: 'portfolio' })
const onDocs = computed(() => props.site === 'docs')

const { content: siteContent } = useSiteContent()
const agentSkillsHref = useAgentSkills().skillsUrl('/')
const docs = useDocs()
const docsHref = docs.docsUrl('/')
/** "" on the portfolio (links are #sections); the portfolio's home URL on the docs site. */
const base = onDocs.value ? docs.portfolioUrl() : ''
const { t, locale, localeUrl, switchLocale } = useI18n()

// The language switch links to the other domain (example.com <-> km.example.com).
const otherLocale = computed(() => (locale.value === 'en' ? 'km' : 'en'))
const otherLocaleUrl = ref('')
const refreshLocaleUrl = () => { otherLocaleUrl.value = localeUrl(otherLocale.value) }
watch(otherLocale, refreshLocaleUrl)

interface NavLink {
  name: string
  /** The portfolio section: "#about". */
  href: string
  /** Where the link goes from this site. */
  url: string
}

const section = (name: string, href: string): NavLink => ({ name, href, url: `${base}${href}` })
const navLinks = computed<NavLink[]>(() => [
  section(t('nav.about'), '#about'),
  section(t('nav.experience'), '#timeline'),
  section(t('nav.education'), '#education'),
  section(t('nav.research'), '#research'),
  section(t('nav.projects'), '#portfolio'),
  section(t('nav.skills'), '#skills'),
  section(t('nav.writing'), '#blog'),
  section(t('nav.contact'), '#contact')
])

/** The "Resources" dropdown: the sites on their own subdomains. */
interface ResourceLink { key: 'docs' | 'skills'; name: string; hint: string; icon: string; url: string; current: boolean }
const resources = computed<ResourceLink[]>(() => [
  { key: 'docs', name: t('nav.docs'), hint: t('nav.docsHint'), icon: 'menu_book', url: docsHref, current: onDocs.value },
  { key: 'skills', name: t('nav.agentSkills'), hint: t('nav.agentSkillsHint'), icon: 'auto_awesome', url: agentSkillsHref, current: false }
])

const isMenuOpen = ref(false)
const scrolled = ref(false)
const activeHref = ref('')
const isDark = ref(false)

const isCurrent = (link: NavLink) => !onDocs.value && activeHref.value === link.href

const resourcesOpen = ref(false)
const resourcesEl = ref<HTMLElement | null>(null)
const resourcesButton = ref<HTMLButtonElement | null>(null)

const closeResources = (focusButton = false) => {
  if (!resourcesOpen.value) return
  resourcesOpen.value = false
  if (focusButton) resourcesButton.value?.focus()
}
// Close when focus (Tab) or a click goes outside the dropdown.
const onResourcesFocusOut = (e: FocusEvent) => {
  if (!resourcesEl.value?.contains(e.relatedTarget as Node | null)) closeResources()
}
const onPointerDown = (e: PointerEvent) => {
  if (resourcesOpen.value && !resourcesEl.value?.contains(e.target as Node)) closeResources()
}
// Escape closes it wherever the focus is (Safari doesn't focus a button when it's clicked).
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && resourcesOpen.value) closeResources(true)
}

const onResourceClick = (e: Event, r: ResourceLink) => {
  resourcesOpen.value = false
  isMenuOpen.value = false
  if (r.key === 'docs' && onDocs.value) {
    // Already on the docs site: go to its home page without reloading.
    e.preventDefault()
    navigateTo('/')
  }
}

/** Scroll to a section of this page. Links elsewhere (the docs site, or back to the portfolio) navigate normally. */
const scrollToSection = (e: Event, href: string) => {
  isMenuOpen.value = false
  const target = onDocs.value || !href.startsWith('#') ? null : document.querySelector(href)
  if (!target) return
  e.preventDefault()
  const y = target.getBoundingClientRect().top + window.scrollY - 72
  window.scrollTo({ top: y, behavior: 'smooth' })
  history.replaceState(null, '', href)
}

// Section positions are measured once (and again on resize), not on every scroll event,
// so scrolling never forces the browser to recalculate layout.
let sectionTops: { href: string; top: number }[] = []
let docHeight = 0
const measure = () => {
  // The docs site has no portfolio sections to track.
  sectionTops = (onDocs.value ? [] : navLinks.value)
    .map(link => {
      const el = document.querySelector<HTMLElement>(link.href)
      return el ? { href: link.href, top: el.getBoundingClientRect().top + window.scrollY } : null
    })
    .filter((s): s is { href: string; top: number } => s !== null)
  docHeight = document.documentElement.scrollHeight
}

const update = () => {
  const y = window.scrollY
  const isScrolled = y > 8
  if (scrolled.value !== isScrolled) scrolled.value = isScrolled

  let current = ''
  for (const s of sectionTops) if (s.top <= y + 140) current = s.href
  if (window.innerHeight + y >= docHeight - 40 && sectionTops.length) {
    current = sectionTops[sectionTops.length - 1]!.href
  }
  if (activeHref.value !== current) activeHref.value = current
}

// At most one update per animation frame.
let ticking = false
const handleScroll = () => {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    update()
    ticking = false
  })
}

let resizeObserver: ResizeObserver | null = null

const toggleDark = () => {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  try { localStorage.setItem('theme', isDark.value ? 'dark' : 'light') } catch {}
}

onMounted(() => {
  refreshLocaleUrl()
  // The theme class was already applied by the inline script in nuxt.config.ts.
  isDark.value = document.documentElement.classList.contains('dark')
  window.addEventListener('scroll', handleScroll, { passive: true })
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeyDown)
  // Re-measure whenever the page height changes (projects/blog load async, fonts, resize).
  resizeObserver = new ResizeObserver(() => {
    measure()
    update()
  })
  resizeObserver.observe(document.body)
  measure()
  update()
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeyDown)
  resizeObserver?.disconnect()
})
</script>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
