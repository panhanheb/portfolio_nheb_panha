---
name: calm-portfolio-ui
description: Scaffold a new Nuxt + Tailwind website with the same UI as the Nheb Panha portfolio (calm neutral palette with one indigo accent, light/dark themes, Inter + Battambang fonts, section/card/button building blocks, subtle scroll and hover motion, optional English/Khmer by domain). Use when the user asks to start a new project, landing page, portfolio or company site "with the same UI/style as the portfolio".
---

# Calm portfolio UI: build a new project with this look

Use this to start a new site that looks and feels like the portfolio. Copy the **tokens, Tailwind config and component classes exactly**: they are the design. Then build pages only from the building blocks below, not from one-off styles.

## 1. Look and feel (rules to keep)

- **Calm and readable:** one neutral scale plus **one accent** (indigo). No gradients on text, no rainbow colors, no heavy shadows.
- **Light and dark themes** share the same class names. Colors come from CSS variables, so never hard-code `zinc-*`/`slate-*` for surfaces or text.
- **Whitespace over decoration:** sections are `py-20 md:py-28`, content is max `72rem` wide, cards are `rounded-2xl`/`rounded-3xl` with a 1px `border-line`.
- **Type:** Inter for Latin, Battambang for Khmer (automatic via `unicode-range`), JetBrains Mono for code. Headings `font-semibold tracking-tight`; body `leading-relaxed text-on-surface-variant`.
- **Icons:** Material Symbols Outlined for UI glyphs (`<span class="material-symbols-outlined">arrow_forward</span>`), `@nuxt/icon` (Iconify, e.g. `mdi:github`, `devicon:flutter`) for brand and tech logos.
- **Motion is subtle and optional:** fade up on scroll, a short hero entrance stagger, card tilt with a cursor spotlight, a shine on primary buttons. Always respect `prefers-reduced-motion`. Animate only `opacity` and `transform`.
- **Accessible by default:** skip link, visible `:focus-visible` ring in the accent, `aria-*` on icon buttons, real `<a href>` for navigation.

## 2. Stack

- Nuxt 4 (`app/` directory), Vue 3, TypeScript
- `@nuxtjs/tailwindcss` with `@tailwindcss/forms` (class strategy) and `@tailwindcss/container-queries`
- `@nuxt/icon`
- Optional: Supabase for content/admin, Cloudflare Workers (`nitro.preset: 'cloudflare_module'`)

```bash
npx nuxi@latest init my-site
cd my-site
npm i -D @nuxtjs/tailwindcss @tailwindcss/forms @tailwindcss/container-queries
npm i @nuxt/icon
```

Copy the font files to `app/assets/fonts/`: `Battambang-Regular.ttf` and `Battambang-Bold.ttf` (Khmer).

## 3. `nuxt.config.ts`

```ts
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  modules: ['@nuxtjs/tailwindcss', '@nuxt/icon'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Site title',
      meta: [
        { name: 'description', content: 'One-sentence description.' },
        { name: 'theme-color', content: '#030712' },
        { property: 'og:type', content: 'website' },
        { name: 'twitter:card', content: 'summary_large_image' }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&display=block' }
      ],
      script: [{
        // Apply the saved/system theme before first paint (no light-mode flash).
        innerHTML: "try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}",
        tagPosition: 'head'
      }]
    }
  }
})
```

## 4. `tailwind.config.ts` (copy exactly)

```ts
import type { Config } from 'tailwindcss'
import forms from '@tailwindcss/forms'
import containerQueries from '@tailwindcss/container-queries'

// Theme colors read RGB channels from CSS variables, so `bg-primary/10` works in both themes.
const themed = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

export default <Partial<Config>>{
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: themed('accent-rgb'),
        'primary-strong': themed('accent-strong-rgb'),
        background: themed('bg-rgb'),
        surface: themed('surface-rgb'),
        line: themed('border-rgb'),
        'on-background': themed('text-rgb'),
        'on-surface': themed('text-rgb'),
        'on-surface-variant': themed('muted-rgb'),
      },
      fontFamily: {
        headline: ['Inter', '"Battambang"', '"Inter Fallback"', 'system-ui', 'sans-serif'],
        body: ['Inter', '"Battambang"', '"Inter Fallback"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      maxWidth: { page: '72rem' },
    },
  },
  plugins: [forms({ strategy: 'class' }), containerQueries],
}
```

**Color tokens: only use these names.**

| Class | Use |
|---|---|
| `bg-background` | page and card background |
| `bg-surface` | alternate sections, chips, subtle fills |
| `border-line` | every border and divider |
| `text-on-surface` | headings, main text |
| `text-on-surface-variant` | secondary text, labels, icons |
| `text-primary` / `bg-primary` | accent: eyebrows, links, primary buttons, active states |
| `bg-primary-strong` | primary button hover |

To rebrand, change only `--accent-rgb` / `--accent-strong-rgb` in both themes (light: the 600/700 shade, dark: the 400/300 shade).

## 5. `app/assets/css/main.css` (copy exactly)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Khmer font, only downloaded when Khmer characters are on the page. */
@font-face {
  font-family: 'Battambang';
  src: url('../fonts/Battambang-Regular.ttf') format('truetype');
  font-weight: 400 500; font-style: normal; font-display: swap;
  unicode-range: U+1780-17FF, U+19E0-19FF, U+200B-200D, U+25CC;
}
@font-face {
  font-family: 'Battambang';
  src: url('../fonts/Battambang-Bold.ttf') format('truetype');
  font-weight: 600 800; font-style: normal; font-display: swap;
  unicode-range: U+1780-17FF, U+19E0-19FF, U+200B-200D, U+25CC;
}
/* Arial scaled to Inter's metrics so text doesn't reflow when Inter loads. */
@font-face {
  font-family: 'Inter Fallback';
  src: local('Arial'), local('Helvetica');
  size-adjust: 107.12%; ascent-override: 90.44%; descent-override: 22.52%; line-gap-override: 0%;
}

@layer base {
  :root {
    --bg-rgb: 255 255 255;
    --surface-rgb: 248 250 252;
    --border-rgb: 226 232 240;
    --text-rgb: 15 23 42;
    --muted-rgb: 71 85 105;
    --accent-rgb: 79 70 229;        /* indigo-600 */
    --accent-strong-rgb: 67 56 202; /* indigo-700 */
    color-scheme: light;
  }
  .dark {
    --bg-rgb: 9 9 11;
    --surface-rgb: 20 20 23;
    --border-rgb: 39 39 42;
    --text-rgb: 244 244 245;
    --muted-rgb: 161 161 170;
    --accent-rgb: 129 140 248;        /* indigo-400 */
    --accent-strong-rgb: 165 180 252; /* indigo-300 */
    color-scheme: dark;
  }
  html {
    scroll-behavior: smooth;
    scroll-padding-top: 80px;
    font-family: Inter, 'Battambang', 'Inter Fallback', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-feature-settings: 'cv11', 'ss01';
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  body {
    min-height: 100vh;
    background-color: rgb(var(--bg-rgb));
    color: rgb(var(--text-rgb));
    overflow-x: hidden;
    transition: background-color 0.3s ease, color 0.3s ease;
  }
  h1, h2, h3, h4 { letter-spacing: -0.02em; }
  ::selection { background: rgb(var(--accent-rgb) / 0.25); }
  :focus-visible { outline: 2px solid rgb(var(--accent-rgb)); outline-offset: 2px; border-radius: 6px; }
}

@layer components {
  .container-page { @apply mx-auto w-full max-w-page px-5 sm:px-8; }
  .section       { @apply py-20 md:py-28; }
  .section-alt   { @apply bg-surface border-y border-line; }
  .eyebrow       { @apply inline-block text-xs font-semibold uppercase tracking-[0.14em] text-primary; }
  .section-title { @apply mt-3 text-3xl font-semibold tracking-tight text-on-surface sm:text-4xl; }
  .section-lead  { @apply mt-4 max-w-2xl text-base leading-relaxed text-on-surface-variant md:text-lg; }
  .card          { @apply rounded-2xl border border-line bg-background transition-colors duration-200; }
  .card-hover    { @apply hover:border-primary/40; }
  .btn {
    @apply inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium
      transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60;
  }
  .btn-primary   { @apply btn bg-primary text-white hover:bg-primary-strong dark:text-zinc-950; }
  .btn-secondary { @apply btn border border-line bg-background text-on-surface hover:border-on-surface-variant/40 hover:bg-surface; }
  .chip {
    @apply inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-on-surface-variant;
  }
  .filter-btn        { @apply rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors; }
  .filter-btn-idle   { @apply border-line text-on-surface-variant hover:border-on-surface-variant/40 hover:text-on-surface; }
  .filter-btn-active { @apply border-on-surface bg-on-surface text-background; }
  .input {
    @apply w-full rounded-lg border border-line bg-background px-3.5 py-2.5 text-sm text-on-surface
      placeholder:text-on-surface-variant/60 transition-colors
      focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20;
  }
  .label { @apply mb-1.5 block text-sm font-medium text-on-surface; }
}

/* ---- Motion (see plugins/motion.client.ts) ---- */
.motion-reveal {
  opacity: 0; transform: translateY(20px);
  transition:
    opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1) var(--reveal-delay, 0ms),
    transform 0.8s cubic-bezier(0.22, 1, 0.36, 1) var(--reveal-delay, 0ms);
}
.motion-reveal.is-revealed { opacity: 1; transform: none; }

/* Section heading: the eyebrow's accent line grows, then title and lead follow. */
.heading-motion .eyebrow::before {
  content: ''; display: inline-block; width: 0; height: 2px; margin-right: 0;
  vertical-align: middle; border-radius: 2px; background: rgb(var(--accent-rgb));
  transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.1s, margin-right 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.1s;
}
.heading-motion.is-revealed .eyebrow::before { width: 1.5rem; margin-right: 0.6rem; }
.heading-motion > * { opacity: 0; transform: translateY(14px); transition: opacity 0.6s ease, transform 0.7s cubic-bezier(0.22, 1, 0.36, 1); }
.heading-motion.is-revealed > * { opacity: 1; transform: none; }
.heading-motion.is-revealed > :nth-child(2) { transition-delay: 0.08s; }
.heading-motion.is-revealed > :nth-child(3) { transition-delay: 0.16s; }

/* v-tilt: cursor spotlight on cards. */
.tilt-card { position: relative; transform-style: preserve-3d; }
.tilt-card::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), rgb(var(--accent-rgb) / 0.12), transparent 45%);
  opacity: 0; transition: opacity 0.35s ease;
}
.tilt-card:hover::after { opacity: 1; }
.tilt-card:hover { box-shadow: 0 18px 40px -18px rgb(var(--accent-rgb) / 0.35); }

/* Primary button shine. */
.btn-primary { position: relative; overflow: hidden; isolation: isolate; }
.btn-primary::before {
  content: ''; position: absolute; inset: 0; z-index: -1;
  background: linear-gradient(110deg, transparent 30%, rgb(255 255 255 / 0.35) 50%, transparent 70%);
  transform: translateX(-120%); transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
.btn-primary:hover::before { transform: translateX(120%); }

/* "Available" ping, floating portrait, glow. */
@keyframes ping-soft { 0% { transform: scale(1); opacity: 0.7; } 80%, 100% { transform: scale(2.4); opacity: 0; } }
.ping-soft { animation: ping-soft 1.8s cubic-bezier(0, 0, 0.2, 1) infinite; }
@keyframes float-soft { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(0, -8px, 0); } }
.float-soft { animation: float-soft 6s ease-in-out infinite; }
@keyframes glow-pulse { 0%, 100% { opacity: 0.45; transform: scale(1); } 50% { opacity: 0.8; transform: scale(1.06); } }
.glow-pulse { animation: glow-pulse 5s ease-in-out infinite; }

/* Scrollbar */
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgb(var(--muted-rgb) / 0.3); border-radius: 10px; border: 2px solid rgb(var(--bg-rgb)); }
::-webkit-scrollbar-thumb:hover { background: rgb(var(--muted-rgb) / 0.5); }

@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}

/* Khmer: taller lines, no negative letter-spacing (it breaks Khmer clusters). */
.font-khmer { font-family: 'Battambang', Inter, system-ui, sans-serif; }
html:lang(km) body { line-height: 1.75; }
html:lang(km) h1, html:lang(km) h2, html:lang(km) h3, html:lang(km) h4,
html:lang(km) .tracking-tight, html:lang(km) .section-title { letter-spacing: 0 !important; line-height: 1.45; }
html:lang(km) .eyebrow, html:lang(km) .uppercase { letter-spacing: 0.02em !important; }
```

## 6. Motion plugin: `app/plugins/motion.client.ts`

Two directives: `v-reveal` (fade up when scrolled into view, optional delay in ms) and `v-tilt` (3D tilt plus spotlight on mouse/pen only). Both do nothing when reduced motion is requested.

```ts
import type { Directive } from 'vue'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type TiltEl = HTMLElement & { __tilt?: { move: (e: PointerEvent) => void; enter: (e: PointerEvent) => void; leave: () => void } }
const tilt: Directive<TiltEl, number | undefined> = {
  mounted(el, binding) {
    if (reducedMotion()) return
    const max = binding.value ?? 6
    el.classList.add('tilt-card')
    let frame = 0
    const enter = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      el.style.transitionDelay = '0ms'
      el.style.transition = 'transform 0.18s ease-out, border-color 0.2s, box-shadow 0.3s'
      el.style.willChange = 'transform'
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width
        const y = (e.clientY - r.top) / r.height
        el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
        el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
        el.style.transform = `perspective(900px) rotateX(${((0.5 - y) * max).toFixed(2)}deg) rotateY(${((x - 0.5) * max).toFixed(2)}deg) translateY(-4px)`
      })
    }
    const leave = () => {
      cancelAnimationFrame(frame)
      el.style.transition = 'transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s, box-shadow 0.3s'
      el.style.transform = ''
      el.style.willChange = ''
    }
    el.__tilt = { move, enter, leave }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
  },
  beforeUnmount(el) {
    if (!el.__tilt) return
    el.removeEventListener('pointerenter', el.__tilt.enter)
    el.removeEventListener('pointermove', el.__tilt.move)
    el.removeEventListener('pointerleave', el.__tilt.leave)
  }
}

type RevealEl = HTMLElement & { __reveal?: IntersectionObserver }
const reveal: Directive<RevealEl, number | string | undefined> = {
  mounted(el, binding) {
    el.classList.add('motion-reveal')
    const delay = Number(binding.value) || 0
    if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`)
    if (reducedMotion()) { el.classList.add('is-revealed'); return }
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) { el.classList.add('is-revealed'); io.disconnect() }
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' })
    io.observe(el)
    el.__reveal = io
  },
  beforeUnmount(el) { el.__reveal?.disconnect() }
}

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('tilt', tilt)
  nuxtApp.vueApp.directive('reveal', reveal)
})
```

For SSR builds, also register no-op `getSSRProps` for both directives, or make the plugin universal and guard `window`.

## 7. Building blocks (compose every page from these)

**Section heading:** `app/components/SectionHeading.vue`
```vue
<template>
  <header v-reveal :class="['heading-motion max-w-3xl', center ? 'mx-auto text-center' : '']">
    <span class="eyebrow">{{ eyebrow }}</span>
    <h2 class="section-title">{{ title }}</h2>
    <p v-if="lead" :class="['section-lead', center ? 'mx-auto' : '']">{{ lead }}</p>
  </header>
</template>
<script setup lang="ts">
defineProps<{ eyebrow: string; title: string; lead?: string; center?: boolean }>()
</script>
```

**Section shell.** Alternate plain and `section-alt` down the page, and give every section an `id` for the nav:
```vue
<section id="services" class="section border-t border-line">        <!-- plain -->
<section id="work" class="section section-alt">                     <!-- alternate background -->
  <div class="container-page">
    <SectionHeading eyebrow="Services" title="What I do" lead="One calm sentence." />
    <div class="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      <article v-for="(item, i) in items" :key="item.title" v-reveal="i * 70" v-tilt class="card card-hover p-6">
        <span class="material-symbols-outlined text-[24px] text-primary">{{ item.icon }}</span>
        <h3 class="mt-4 text-lg font-semibold text-on-surface">{{ item.title }}</h3>
        <p class="mt-2 text-sm leading-relaxed text-on-surface-variant">{{ item.body }}</p>
      </article>
    </div>
  </div>
</section>
```

**Feature/project card (rich):** `rounded-3xl border border-line bg-background p-6 sm:p-7`, a soft accent wash at the top (`absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-primary/[0.06] to-transparent`), a 64px logo tile (`h-16 w-16 rounded-2xl bg-white shadow-md ring-1 ring-black/5 dark:ring-white/10`), an uppercase `text-xs font-semibold tracking-wider text-primary` category, a status pill `rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px]`, and `chip`s for tech tags.

**Filters + search:** a row of `filter-btn` buttons using `filter-btn-active`/`filter-btn-idle` and `aria-pressed`; search is `.input !pl-10` with a `search` symbol positioned inside it.

**Buttons:** `btn-primary` for the one main action per view (add an `arrow_forward` icon that nudges on `group-hover:translate-x-0.5`), `btn-secondary` for the rest, `btn-secondary !px-3` for icon-only buttons (with `aria-label`).

**Forms:** `<label><span class="label">Name</span><input class="input" /></label>`; grids `grid gap-4 sm:grid-cols-2`.

## 8. Page skeleton

**Layout:** `app/layouts/default.vue`
```vue
<template>
  <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-white focus:text-xs focus:font-bold">Skip to content</a>
  <ScrollProgress />
  <Header />
  <main id="main"><slot /></main>
  <Footer />
</template>
```

**Header:** `fixed inset-x-0 top-0 z-50 h-16`. It is transparent at the top and becomes `border-b border-line bg-background/85 backdrop-blur-md` after 8px of scroll or while the mobile menu is open. It has a logo plus name on the left and section links (`text-sm font-medium`, active = `text-on-surface`, idle = `text-on-surface-variant`) from `xl:` up. On the right: an optional language switch, a theme toggle (`h-9 w-9 rounded-lg border border-line` with a `light_mode`/`dark_mode` symbol that saves `theme` to localStorage and toggles `.dark` on `<html>`), a `btn-primary` CTA from `sm:`, and a hamburger below `xl:`. Smooth-scroll to sections with a 72px offset, and highlight the active section from measured section positions (not on every scroll event).

**Scroll progress:** a fixed 3px bar at the top, `transform: scaleX(progress)` updated in `requestAnimationFrame`, background `linear-gradient(90deg, rgb(var(--accent-rgb) / 0.6), rgb(var(--accent-rgb)))`.

**Hero:** `relative overflow-hidden pt-32 pb-20 md:pt-40 md:pb-28`, a 12-column grid (text `lg:col-span-7`, image `lg:col-span-5`).
- Availability pill: `rounded-full border border-line bg-background px-3 py-1 text-sm` with an emerald `ping-soft` dot.
- `h1` `text-5xl sm:text-6xl font-bold tracking-tight`, role line `text-xl sm:text-2xl text-on-surface-variant`, intro `max-w-xl md:text-lg`.
- CTA row: `btn-primary`, `btn-secondary`, then an icon button.
- Facts row: `dl grid grid-cols-3 border-t border-line pt-6` (dt `text-xs uppercase tracking-wider`, dd `text-sm font-semibold`).
- Image: `float-soft`, a `glow-pulse bg-primary/20 blur-3xl` halo, a framed `aspect-square rounded-3xl border border-line` photo that fades in on load.
- Backdrop (scoped CSS): a static accent glow plus a 56px grid, masked to fade out:
```css
.hero { contain: paint; }
.hero-backdrop {
  background-image:
    radial-gradient(ellipse 60% 55% at 50% -5%, rgb(var(--accent-rgb) / 0.14), transparent 70%),
    linear-gradient(to right, rgb(var(--border-rgb) / 0.55) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(var(--border-rgb) / 0.55) 1px, transparent 1px);
  background-size: 100% 100%, 56px 56px, 56px 56px;
  -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 0%, #000 35%, transparent 80%);
  mask-image: radial-gradient(ellipse 75% 65% at 50% 0%, #000 35%, transparent 80%);
}
.hero-in { animation: heroIn 0.7s cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: var(--d, 0ms); }
@keyframes heroIn { from { opacity: 0; transform: translate3d(0, 12px, 0); } to { opacity: 1; transform: none; } }
```
Stagger the hero lines with `style="--d: 0ms"`, `60ms`, `120ms`, `180ms`, `240ms`, `300ms`.

**Footer:** a `bg-surface border-t border-line` grid of four columns (brand + tagline + social icons, quick links, services, contact info with `mdi:*` icons in `text-primary`), then a copyright row.

## 9. Optional: English / Khmer by domain (SEO)

When the site needs Khmer, follow the portfolio's pattern:
- `example.com` = English (default), `km.example.com` = Khmer. The language comes from the host and is never stored in localStorage.
- `shared/locale.ts`: `localeFromHost`, `hostForLocale`, `originForLocale`, plus per-language `SEO` title/description/og:locale.
- `server/plugins/localeHead.ts` (Nitro `render:html` hook): write `lang`, title, description, og tags, canonical and `hreflang` (`en`, `km`, `x-default`) into the HTML shell for each host.
- `server/routes/sitemap.xml.ts` and `robots.txt.ts`, per host. Don't ship a static `public/robots.txt`, because it would be served instead.
- The language switch is a real `<a href hreflang>` to the other domain, keeping the path and `#hash`.
- Translated content: English decides list structure (items, order, logos, icons). Khmer overrides only text, matched by index, and empty Khmer falls back to English.
- On Cloudflare, add both hosts as Worker custom domains in `wrangler.jsonc` `routes` and set `NUXT_PUBLIC_SITE_URL`.

## 10. Checklist before calling it done

- [ ] Only token colors (`background`, `surface`, `line`, `on-surface*`, `primary*`); no raw grays for surfaces or text.
- [ ] Both themes checked; no flash on load (the inline theme script is present).
- [ ] Every section uses `section` + `container-page` + `SectionHeading`; alternating `section-alt`.
- [ ] One `btn-primary` per view; icon-only buttons have `aria-label`.
- [ ] `v-reveal` on headings and cards (stagger `i * 70`, cap around 5 items); `v-tilt` only on interactive cards.
- [ ] Reduced motion: nothing moves; no `filter: blur()` on large scrolling elements.
- [ ] Images have `width`/`height` (or an aspect box) and `loading="lazy"` below the fold.
- [ ] Skip link works, focus ring is visible, nav links are real anchors.
- [ ] Khmer pages (if any): `lang="km"`, no negative letter-spacing, Battambang loads.
- [ ] `nuxt build` passes.
