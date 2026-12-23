<template>
  <header
    class="fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-300"
    :class="[
      scrolled || isMenuOpen
        ? 'border-b border-line bg-background/85 backdrop-blur-md'
        : 'border-b border-transparent bg-transparent',
      { dark: overHero }
    ]"
  >
    <nav class="container-page flex h-16 items-center justify-between" aria-label="Main">
      <!-- Logo -->
      <a :href="homeUrl" class="flex shrink-0 items-center gap-2.5" @click="(e) => scrollToSection(e, '#hero')">
        <SeasonalLogo surface="dark" decorative class="h-8 w-8 rounded-lg bg-zinc-900 p-1 ring-1 ring-line" />
        <span class="whitespace-nowrap text-[15px] font-semibold tracking-tight text-on-surface">{{ siteContent.profile.name }}</span>
      </a>

      <!-- Desktop links. The bar is capped at max-w-page (72rem) at every desktop width, so the
           spacing stays the same on wider screens: there is no extra room to spend on it. -->
      <ul class="hidden items-center gap-0.5 xl:flex">
        <li v-for="link in leadLinks" :key="link.href">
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
        <!-- Work: Research, Projects, Skills, Writing -->
        <li ref="workEl" class="relative" @focusout="(e) => onMenuFocusOut('work', e)">
          <button
            ref="workButton"
            type="button"
            class="flex items-center gap-0.5 whitespace-nowrap rounded-md py-2 pl-2 pr-1 text-sm font-medium transition-colors"
            :class="workCurrent || openMenu === 'work' ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
            :aria-expanded="openMenu === 'work'"
            aria-controls="work-menu"
            @click="toggleMenu('work')"
          >
            {{ t('nav.work') }}
            <span class="material-symbols-outlined text-[18px] transition-transform duration-200" :class="{ 'rotate-180': openMenu === 'work' }" aria-hidden="true">expand_more</span>
          </button>
          <Transition name="pop">
            <div
              v-show="openMenu === 'work'"
              id="work-menu"
              class="absolute left-0 top-full mt-2 w-[17.5rem] origin-top-left rounded-2xl border border-line bg-background p-1.5 shadow-xl shadow-black/10 dark:shadow-black/40"
            >
              <a
                v-for="link in workLinks"
                :key="link.href"
                :href="link.url"
                class="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface focus-visible:bg-surface"
                :aria-current="isCurrent(link) ? 'true' : undefined"
                @click="(e) => onWorkClick(e, link)"
              >
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  :class="isCurrent(link) ? 'bg-primary text-white dark:text-zinc-950' : 'bg-primary/10 text-primary'"
                >
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ link.icon }}</span>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-semibold text-on-surface">{{ link.name }}</span>
                  <span class="block truncate text-xs text-on-surface-variant">{{ link.hint }}</span>
                </span>
                <span v-if="isCurrent(link)" class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">check</span>
              </a>
            </div>
          </Transition>
        </li>
        <li v-for="link in tailLinks" :key="link.href">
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
        <li ref="resourcesEl" class="relative ml-1" @focusout="(e) => onMenuFocusOut('resources', e)">
          <button
            ref="resourcesButton"
            type="button"
            class="flex items-center gap-0.5 whitespace-nowrap rounded-md py-2 pl-2 pr-1 text-sm font-medium transition-colors"
            :class="onDocs
              ? 'bg-primary !pl-3 text-white shadow-sm shadow-primary/30 dark:text-zinc-950'
              : openMenu === 'resources' ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
            :aria-expanded="openMenu === 'resources'"
            aria-controls="resources-menu"
            @click="toggleMenu('resources')"
          >
            {{ onDocs ? t('nav.docs') : t('nav.resources') }}
            <span class="material-symbols-outlined text-[18px] transition-transform duration-200" :class="{ 'rotate-180': openMenu === 'resources' }" aria-hidden="true">expand_more</span>
          </button>
          <Transition name="pop">
            <div
              v-show="openMenu === 'resources'"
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

        <a :href="contactUrl" class="btn-primary hidden whitespace-nowrap !px-4 !py-2 sm:inline-flex" @click="(e) => scrollToSection(e, '#contact')">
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
            <a :href="contactUrl" class="btn-primary w-full" @click="(e) => scrollToSection(e, '#contact')">{{ t('nav.contactMe') }}</a>
          </li>
        </ul>
      </div>
    </Transition>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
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
const route = useRoute()
const homeUrl = computed(() => onDocs.value ? `${base}#hero` : route.path === '/' ? '#hero' : '/#hero')
const contactUrl = computed(() => onDocs.value ? `${base}#contact` : route.path === '/' ? '#contact' : '/#contact')

// The language switch links to the other domain (example.com <-> km.example.com).
const otherLocale = computed(() => (locale.value === 'en' ? 'km' : 'en'))
const otherLocaleUrl = ref('')
const refreshLocaleUrl = () => { otherLocaleUrl.value = localeUrl(otherLocale.value) }
watch(otherLocale, refreshLocaleUrl)

interface NavLink {
  name: string
  /** A portfolio section ("#about") or standalone page ("/about"). */
  href: string
  /** Where the link goes from this site. */
  url: string
  /** In the "Work" menu: a Material Symbols icon and a line under the name. */
  icon?: string
  hint?: string
}

const section = (name: string, href: string, icon?: string, hint?: string): NavLink => ({
  name,
  href,
  url: onDocs.value ? `${base}${href}` : route.path === '/' ? href : `/${href}`,
  icon,
  hint
})
const page = (name: string, path: string): NavLink => ({
  name,
  href: path,
  url: onDocs.value ? `${base}${path.replace(/^\//, '')}` : path
})
// The bar: the lead links, the "Work" menu, then the tail links (the mobile menu lists them all).
const leadLinks = computed<NavLink[]>(() => [
  page(t('nav.about'), '/about'),
  section(t('nav.experience'), '#timeline'),
  section(t('nav.education'), '#education')
])
const workLinks = computed<NavLink[]>(() => [
  section(t('nav.research'), '#research', 'science', t('research.title')),
  section(t('nav.projects'), '#portfolio', 'apps', t('projects.title')),
  section(t('nav.skills'), '#skills', 'construction', siteContent.value.skills.title),
  section(t('nav.writing'), '#blog', 'edit_note', t('blog.title'))
])
const tailLinks = computed<NavLink[]>(() => [section(t('nav.contact'), '#contact')])
const navLinks = computed<NavLink[]>(() => [...leadLinks.value, ...workLinks.value, ...tailLinks.value])

/** The "Resources" dropdown: the sites on their own subdomains. */
interface ResourceLink { key: 'docs' | 'skills'; name: string; hint: string; icon: string; url: string; current: boolean }
const resources = computed<ResourceLink[]>(() => [
  { key: 'docs', name: t('nav.docs'), hint: t('nav.docsHint'), icon: 'menu_book', url: docsHref, current: onDocs.value },
  { key: 'skills', name: t('nav.agentSkills'), hint: t('nav.agentSkillsHint'), icon: 'auto_awesome', url: agentSkillsHref, current: false }
])

const isMenuOpen = ref(false)
const scrolled = ref(false)
// The home hero is always dark. While the clear bar sits on it, the bar takes dark colors too,
// in either theme; once the page scrolls (or a menu opens) it follows the theme again.
const overHero = computed(() => !onDocs.value && route.path === '/' && !scrolled.value && !isMenuOpen.value)
const activeHref = ref('')
const isDark = ref(false)

const isCurrent = (link: NavLink) => !onDocs.value && (link.href.startsWith('/')
  ? route.path === link.href
  : route.path === '/' && activeHref.value === link.href)
/** The section on screen is one of the "Work" menu's. */
const workCurrent = computed(() => workLinks.value.some(isCurrent))

/* The bar's dropdowns ("Work" and "Resources"): one open at a time. */
type MenuKey = 'work' | 'resources'
const openMenu = ref<MenuKey | null>(null)
const workEl = ref<HTMLElement | null>(null)
const workButton = ref<HTMLButtonElement | null>(null)
const resourcesEl = ref<HTMLElement | null>(null)
const resourcesButton = ref<HTMLButtonElement | null>(null)
const menus = { work: { el: workEl, button: workButton }, resources: { el: resourcesEl, button: resourcesButton } }

const toggleMenu = (key: MenuKey) => {
  openMenu.value = openMenu.value === key ? null : key
}
const closeMenu = (focusButton = false) => {
  const key = openMenu.value
  if (!key) return
  openMenu.value = null
  if (focusButton) menus[key].button.value?.focus()
}
// Close when focus (Tab) or a click goes outside the open dropdown.
const onMenuFocusOut = (key: MenuKey, e: FocusEvent) => {
  if (openMenu.value === key && !menus[key].el.value?.contains(e.relatedTarget as Node | null)) closeMenu()
}
const onPointerDown = (e: PointerEvent) => {
  const key = openMenu.value
  if (key && !menus[key].el.value?.contains(e.target as Node)) closeMenu()
}
// Escape closes it wherever the focus is (Safari doesn't focus a button when it's clicked).
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && openMenu.value) closeMenu(true)
}

const onWorkClick = (e: Event, link: NavLink) => {
  openMenu.value = null
  scrollToSection(e, link.href)
}

const onResourceClick = (e: Event, r: ResourceLink) => {
  openMenu.value = null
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
  const target = onDocs.value || route.path !== '/' || !href.startsWith('#') ? null : document.querySelector(href)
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
  sectionTops = (onDocs.value || route.path !== '/' ? [] : navLinks.value)
    .map(link => {
      if (!link.href.startsWith('#')) return null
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

watch(() => route.path, async () => {
  await nextTick()
  measure()
  update()
})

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
