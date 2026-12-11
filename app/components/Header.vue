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
            :class="isCurrent(link)
              ? link.docs ? 'bg-primary !px-3 text-white shadow-sm shadow-primary/30 dark:text-zinc-950' : 'text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'"
            :aria-current="isCurrent(link) ? (link.docs ? 'page' : 'true') : undefined"
            @click="(e) => onNavClick(e, link)"
          >
            {{ link.name }}
          </a>
        </li>
        <!-- The skills site lives on its own subdomain (skill.example.com). -->
        <li>
          <a
            :href="agentSkillsHref"
            class="flex items-center gap-0.5 whitespace-nowrap rounded-md px-2 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface"
          >
            {{ t('nav.agentSkills') }}
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_outward</span>
          </a>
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
              :aria-current="isCurrent(link) && link.docs ? 'page' : undefined"
              @click="(e) => onNavClick(e, link)"
            >
              {{ link.name }}
            </a>
          </li>
          <li>
            <a :href="agentSkillsHref" class="flex items-center gap-1 rounded-md px-2 py-3 text-base font-medium text-on-surface">
              {{ t('nav.agentSkills') }}
              <span class="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">arrow_outward</span>
            </a>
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
  /** "#about" for the page's sections; the docs link is the docs site. */
  href: string
  /** Where the link goes from this site. */
  url: string
  docs?: boolean
}

const section = (name: string, href: string): NavLink => ({ name, href, url: `${base}${href}` })
const navLinks = computed<NavLink[]>(() => [
  section(t('nav.about'), '#about'),
  section(t('nav.experience'), '#timeline'),
  section(t('nav.education'), '#education'),
  section(t('nav.research'), '#research'),
  section(t('nav.projects'), '#portfolio'),
  section(t('nav.skills'), '#skills'),
  { name: t('nav.docs'), href: 'docs', url: docsHref, docs: true },
  section(t('nav.writing'), '#blog'),
  section(t('nav.contact'), '#contact')
])

const isMenuOpen = ref(false)
const scrolled = ref(false)
const activeHref = ref('')
const isDark = ref(false)

const isCurrent = (link: NavLink) => (link.docs ? onDocs.value : activeHref.value === link.href)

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

const onNavClick = (e: Event, link: NavLink) => {
  if (link.docs && onDocs.value) {
    // Already on the docs site: go to its home page without reloading.
    e.preventDefault()
    isMenuOpen.value = false
    navigateTo('/')
    return
  }
  scrollToSection(e, link.href)
}

// Section positions are measured once (and again on resize), not on every scroll event,
// so scrolling never forces the browser to recalculate layout.
let sectionTops: { href: string; top: number }[] = []
let docHeight = 0
const measure = () => {
  sectionTops = navLinks.value
    .filter(link => !onDocs.value && link.href.startsWith('#'))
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
</style>
