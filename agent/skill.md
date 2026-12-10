---
name: calm-portfolio-ui
description: Scaffold a new Nuxt + Tailwind website with the same UI as the Nheb Panha portfolio (calm neutral palette with one indigo accent, light/dark themes, Inter + Battambang fonts, section/card/button building blocks, subtle scroll and hover motion, optional English/Khmer by domain). Use when the user asks to start a new project, landing page, portfolio or company site "with the same UI/style as the portfolio".
metadata:
  category: Web design
  tags: nuxt, tailwind, design system, dark mode, i18n
---

# Calm portfolio UI: build a new project with this look

Use this to start a new site that looks and feels like the portfolio. Copy the **tokens, Tailwind config and component classes exactly**: they are the design. Then build pages only from the building blocks below, not from one-off styles.

## 1. Look and feel (rules to keep)

- **Calm and readable:** one neutral scale plus **one accent** (indigo). No gradients on text, no rainbow colors, no heavy shadows.
- **Light and dark themes** share the same class names. Colors come from CSS variables, so never hard-code `zinc-*`/`slate-*` for surfaces or text.
- **Whitespace over decoration:** sections are `py-20 md:py-28`, content is max `72rem` wide, cards are `rounded-2xl`/`rounded-3xl` with a 1px `border-line`.
- **Type:** Inter for Latin, Battambang for Khmer (automatic via `unicode-range`), JetBrains Mono for code. Headings `font-semibold tracking-tight`; body `leading-relaxed text-on-surface-variant`.
- **Icons:** Material Symbols Outlined for UI glyphs (`<span class="material-symbols-outlined">arrow_forward</span>`), `@nuxt/icon` (Iconify, e.g. `mdi:github`, `devicon:flutter`) for brand and tech logos.
- **Motion is subtle and optional:** fade up on scroll, a short hero entrance stagger, an interactive blueprint grid behind the hero, card tilt with a cursor spotlight, a shine on primary buttons. Always respect `prefers-reduced-motion`. Animate only `opacity` and `transform` (canvas drawing is the one exception).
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
- Interactive grid (`app/components/HeroGrid.vue`, placed right after the backdrop div): two canvases over the CSS grid, which stays as the base so the hero renders before it mounts. The **base canvas** is drawn once (again on resize or theme change): a 7px `+` on every 56px crossing in `--muted-rgb` at 0.3, a slightly stronger line every 4 cells, faded with the same ellipse as the CSS mask. The **live canvas** runs at about 30fps: grid marks within 150px of a mouse or pen brighten to the accent (they don't move or grow), dashed crosshair lines fade out over 360px from the pointer, an `X 0000 · Y 0000` mono readout in a small bordered box follows the cursor (flipping near the edges), and up to three short accent streaks run along grid lines inside the visible fade. It runs only while the hero is on screen and the tab is visible, re-tints when `.dark` changes on `<html>`, ignores touch, and draws only the base layer under reduced motion.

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





# Design System & Architecture Guidelines: `icons.pphat.me`

`icons.pphat.me` is a modern, developer-first Vector Icon Studio and Registry Explorer built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, and **`@pphatdev/registry`**.

---

## 🎨 1. Design Identity & Aesthetics

### A. Color Palette & HSL Tokens
The application utilizes a dark/light responsive color palette defined with HSL CSS custom variables in `globals.css` with `@theme inline` in Tailwind CSS v4:

| Token | Light Mode (Default) | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `hsl(150 20% 99%)` | `hsl(212 22% 6%)` | Main viewport & canvas backdrop |
| `--foreground` | `hsl(200 20% 10%)` | `hsl(210 20% 96%)` | Primary text & icon defaults |
| `--card` / `--popover` | `hsl(0 0% 100%)` | `hsl(212 20% 9%)` | Cards, panels, dialogs (`bg-card`) |
| `--primary` | `hsl(162 88% 26%)` | `hsl(158 64% 52%)` | Brand accent (Emerald), active states, badges |
| `--accent` | `hsl(156 55% 94%)` | `hsl(160 40% 13%)` | Soft mint hover / selected fills |
| `--ring` | `hsl(162 80% 32%)` | `hsl(158 64% 52%)` | Focus outlines |
| `--muted` | `hsl(160 14% 95%)` | `hsl(212 16% 13%)` | Background fills for controls & pills |
| `--muted-foreground` | `hsl(200 8% 38%)` | `hsl(212 10% 66%)` | Secondary text |
| `--border` | `hsl(160 12% 88%)` | `hsl(212 14% 18%)` | Subtly defined component boundaries |
| `--destructive` / `--warning` / `--success` | red / amber / green | brighter variants | Status colors |
| `--code*` | same in both themes | same in both themes | Code & terminal surfaces: `bg-code`, `bg-code-header`, `border-code-border`, `text-code-foreground`, `text-code-muted` |

### B. Typography
- **Display & UI Font**: `Plus Jakarta Sans` (`font-sans`).
- **Code & Monospace**: `JetBrains Mono` (`font-mono`).

### C. Visual Effects & Glassmorphic Utilities
- **Glass Panels**: `.glass-panel` utility applies backdrop blur (`backdrop-blur-xl`), subtle borders, and glassmorphic translucency.
- **Ambient Radial Backlight Glow**: Components feature multi-layered radial blur glows (`bg-primary/15 rounded-none blur-2xl`) lighting up on hover.
- **Animations**:
  - `animate-ripple`: Concentric expanding ripple rings (`scale(0.8)` to `scale(2)`).
  - `animate-ping`: Live status indicator dot pulsing effect.
  - `animate-pulse-slow`: Subtle opacity breathing effect (`pulse-slow 3s infinite`).

---

## 🚀 2. Hero Section Concepts

### A. Home Page Hero (`HeroSection.tsx`)
- **Navbar (`Header.tsx`)**: One square glass bar (`bg-card/95`, blurred) with neutral corner brackets and no wordmark. It follows the light/dark theme, except as the home hero's left rail, where it takes the `dark` class to match the always-dark hero (the colors cross-fade over 300ms). Contents: `01 HOME`, `02 ICON`, `03 DOC`, `04 BLOG`, a divider, then theme, GitHub and npm (`@pphatdev/registry`, in npm red `#CB3837`) buttons. The active page gets a muted fill and a 2px brand-green indicator on its bottom edge; on hover a neutral indicator grows in. By default the bar is centered at the top of the screen. **On /icons, /docs and /blog it stays docked on the left rail the whole way down. On home, on screens ≥1312px (82rem) wide and ≥680px tall** (the `dock:` custom variant), while the hero is on screen, the same bar is rotated 90° counter-clockwise about its top-left corner and parked 24px from the left edge, vertically centered (its measured width sets `--nav-w`), as a 48px rail that matches the old rail: text reads bottom to top, Blog at the top down to Home, then the theme, GitHub and npm buttons at the bottom, with the indicator on the left edge. To get there the rail layout puts the icon group at the start of the bar and the indicator on its top edge; those parts fade out for 150ms while they switch, and the icons counter-rotate to stay upright. When the hero's bottom edge scrolls past the top of the screen the bar moves in two steps: it **swings** up into a horizontal bar at the top-left (450ms, `rotate` + `top`), then **slides** right to the top center (500ms, `left` + `translate`). Scrolling back plays it in reverse: slide back to the corner, then swing down. **While the Playground, the FAQ handbook or the footer spans the middle of the screen** (`RIGHT_RAIL_SECTIONS`, so from the Playground to the bottom of the page), the bar goes to a matching rail on the right edge: it slides to the top-right corner, then swings down (pivoting on the bar's bottom-right corner). The bar itself stays at -90°, like the left rail, with the theme, GitHub and npm buttons at the bottom. **Only the menu links** are flipped 180°, with no animation of their own: they switch instantly halfway through the swing, while the bar is diagonal, so on the right rail they read top to bottom: Home at the top down to Blog, with the indicator on the right (outer) edge. The icons stay upright through every step. Leaving those sections reverses it (moving between those sections keeps the rail in place): the bar swings up (the links flip back mid-swing) and slides to the center. **Crisp text**: rotated text blurs when it lands on a half pixel, so every bar and rail position is rounded with CSS `round(…, 1px)` and the bar's width is kept even (`min-width` set to the measured width rounded up to an even number). **First load**: the bar slides in 160px from the left and fades in (0.8s, 0.15s delay; `nav-enter`). The animation runs on a full-screen wrapper, so it moves in screen space whether the bar starts as the rail or the top bar; reduced motion skips it. **Moves are queued**, so the bar stays smooth while the page scrolls toward a section (fast scrolling, or a smooth jump to an `id` like `#playground`): a new position must hold briefly (140ms × `k`) before the bar reacts, a move never starts while the previous one is still running, and left ⇄ right always goes through the top bar. **Move speed follows scroll speed**: as each move starts, the recent scroll speed `v` (px/ms, smoothed, 0 after 250ms of stillness) sets a duration multiplier `k = clamp(1.3 / (1 + 0.35·v), 0.35, 1.3)`. Every slide, swing and delay, and the settle wait, is multiplied by `k`. A page that has stopped gets a relaxed move (about 1.2s), a normal wheel scroll about the base speed (about 0.9s), and a fast fling or section jump the quickest (about 0.3s). In-page jumps scroll smoothly (`scroll-smooth`, instant under reduced motion) and stop 80px below the top (`scroll-pt-20`) so the section heading clears the bar. Reduced motion makes it instant. The rail ends 72px from the edge, so it needs that much side margin beside the 72rem content, which sets the 82rem threshold.
- **Dark-only hero**: `HeroSection` carries the `dark` class, which scopes the dark theme tokens to the hero. It looks the same whether the site is in light or dark mode. `TechField` reads its colors from its own canvas, not from `<html>`, so the scoped tokens apply to it.
- **Hero color rule**: Brand green (`--primary`) is limited to the registry logo mark, the navbar and status lights. Every payload type (icons, components, skills) uses the same sky accent `#38bdf8` for the active repo, its path, packet and file. Everything else (brackets, borders, prompts, editor chrome, backdrop) is neutral.
- **Blueprint HUD backdrop (`TechField.tsx`)**: The hero background is a neutral canvas (`--muted-foreground`/`--border`, no brand green). It draws a blueprint grid with major lines every 4 cells, `+` marks where they cross (no in-between dots), drawn at 30% strength. Marks within 150px of the pointer brighten (they do not move or grow), and dashed crosshair lines with an `X 0000 · Y 0000` readout follow the cursor. Short signal streaks run along the major grid lines, cells on those lines briefly flash, and numbered rulers run down both side edges and along the top edge. It runs at about 30fps only while on screen and while the tab is visible, re-tints when the theme changes, and stays static under reduced motion.
- **Floating tech glyphs (`FloatingGlyphs.tsx`)**: ten faint outline icons (`cpu`, `tty`, `git`, `db`, `json`, `pkg`, `srv`, `stack`, `net`, `tsx`) sit around the hero's edges, clear of the diagram. Each is in a small corner-ticked frame with a tiny mono label, in `--muted-foreground` at 25–30%. Each bobs 10px and tilts a few degrees on its own 10–15s cycle (`glyph-drift`). **On scroll** they move with parallax: bigger icons read as nearer and rise faster (0.15–0.5px per scrolled px). Each drifts outward toward its own side and turns slightly, and the field fades as the hero scrolls away. One `--sy` CSS variable is updated per frame (no React re-renders), capped just past the hero. They stay still under reduced motion and are hidden below `md`.
- **Visual-only hero**: no visible title block. A screen-reader-only `<h1>` (`@pphatdev/registry Documentation`) and description stay in place for SEO and accessibility.
- **Registry Flow Visual (`RegistryFlow.tsx`)**: The hero's main visual, a hub concept with soft, rounded shapes (it deliberately breaks from the square `rounded-none` style used elsewhere). Three GitHub repos (`icons`, `components`, `skills`) feed into a glowing circular **registry hub** along curved SVG paths. A gradient stream then carries files into a window labelled **~/my-app**, where each file lands in the tree and its code appears as a preview. A command card under the hub shows `❯ pphat add …` with step pills (fetch → transform → write). The visual runs in **batches** of three items, one per repo row (batch 1: `react.svg`, `button`, `security-audit`; batch 2: `github.svg` → Nuxt, `card`, a `your-org/skills` `release-notes` skill). Each item goes through five phases. Rows light up in turn (01 → 02 → 03), and finished rows keep their highlight. After row 3 the rows slide up and fade one after another (650ms, staggered), then the next batch's rows rise 28px in from below (`row-rise`, staggered; the shift wrapper snaps back without a transition, so they never drop in from above), and the my-app explorer and access log start fresh. Each row's second line names its item, so a new batch reads as new items. Labelled packets ride the paths using SMIL `animateMotion`, started with `beginElement()`. Small background particles flow all the time and the orbit rings rotate. On desktop it sits on a fixed-aspect stage (1000×470); on mobile it stacks vertically. It pauses offscreen and respects `prefers-reduced-motion`.
- **Terminal Stream Showcase (`TerminalShowcase.tsx`)**: Moved to its own section directly below the hero. Real-time simulated terminal output window featuring reactive `useEffect` session replay on package manager changes, play/pause controls, and an inline borderless live stream status dot indicator.

### B. Icons Page Hero (`Hero.tsx`)
The nav stays docked on the left rail for the whole /icons page (never the top bar or the right rail); The hero fills the screen from `md` up, with its content centered vertically. On dock screens it also runs up under the bar (`dock:-mt-24 dock:min-h-svh`). Same tech style as the home page: square, hairline borders, mono labels, side rulers plus a bottom ruler (`SideRulers`, `edges="bottom"`), no background grid, and no glows. The home hero's floating tech glyphs (`FloatingGlyphs`, same drift and scroll parallax) float in the backdrop too, minus `srv` and `stack`, which would sit on the chip. On screens ≥100rem the home hero's **registry chip** (`ChipBackdrop.tsx`: chip, pins, die grid, logo, slow scan line, dashed orbit rings, sky satellites, `SVG → TSX` tag) sits in the right gutter, centered between the container and the edge, and on load slides in from the right edge while growing from 40% to full size (`chip-enter`, 1.4s) or gradient text.
- **Spec sheet (left)**: `// icon studio · v1.5.1` label, h1 "Customizable icons library", and a one-line intro. A bracketed readout strip shows `icons` (live count from the registry's `brands.json`), `formats 3`, `sizes any` and `license MIT`. A dark command block has an `install` strip with an npm / pnpm / bun switch and `$ npx|pnpm dlx|bunx pphat add icon <name>` with a copy button. A "browse the library ↓" link goes to `#explore`.
- **Specimen (right)**: a bracketed 4×4 hairline grid of 16 real registry icons: `kfemeetup` pinned first, the rest picked evenly across the list and loaded from their SVG files. An inspector focus (brackets, slight zoom) steps to the next cell every 1.6s, pauses on hover, and moves when you click a cell. A `NN / 16` counter sits in the header. A dark footer shows `inspect <name>` and the matching `pphat add icon <name>` with a copy button.

---

## 💎 3. Browse Library (`ClientIconGrid.tsx`, `#explore`)

Same tech style as the home sections: side rulers plus a top ruler (`SideRulers`, `edges="top"`), square hairlines, mono labels, and no glows or floating cards. Search, category, size, stroke and color still sync to the URL (`q`, `filter`, `size`, `stroke`, `color`). Picking an icon still opens `CopyDrawer`.

- **Header**: `// library` label, h2 "Browse the library", a one-line intro, and a bracketed readout strip (`total`, `brands`, `regular`).
- **Workbench**: one bracketed hairline frame, full width like the home playground (`px-4 sm:px-6 dock:px-24`; the header stays in the `max-w-6xl` container).
  - **Toolbar** (sticky at `top-20` under the top bar; at `top-0` on dock screens, where the nav is a left rail; on a blurred background): a `$ find` prompt input with `clear` and a live `N matches` count, plus segmented category tabs (All / Brands / Regular with counts). The active tab is inverted (`bg-foreground text-background`).
  - **Controls (left, sticky on `lg` at `top-32`, or `top-12` on dock screens, under the toolbar)**: a `controls` header with `reset`. **size** (16–96 slider, presets 24/32/48/64), **stroke** (0.5–3 slider, presets 1–3; hidden for Brands) and **color** (swatch plus hex field, 8 hairline preset swatches). Presets are hairline segmented buttons.
  - **Grid**: hairline cells (`gap-px bg-border`, 2–8 columns: 5 at `xl`, 6 at `2xl`, 8 from 112rem). Each cell shows a `001` index, the icon at the chosen size and color, and its name over a dashed rule. On hover the cell gets corner brackets, shows the px size and `get →`, and the icon scales up slightly.
  - **Status strip**: `showing N / M`, a hairline progress bar, and `load more ↓` (or `end`). It doubles as the infinite-scroll trigger (24 more icons at a time).

### Icon popup (`CopyDrawer.tsx`)
A bottom sheet that opens when you pick an icon. It still closes with a drag down, the backdrop or `Esc`, and locks page scroll. Inside the `max-w-6xl` column sits one bracketed hairline frame:
- **Header**: `// inspect`, the icon name, `{size}px · stroke {w}`, a `downloads` readout (top-100 icons only), and an `esc ×` close cell.
- **Stage (left, always dark)**: a toolbar with `canvas` dots / grid / solid and zoom `1.0× 1.5× 2.0×` as inverted segmented cells. The canvas has center crosshair keylines and a dashed artboard with corner brackets and a `48 × 48` label. A spec strip shows the color swatch and hex, stroke, viewBox and zoom.
- **Output (right)**: SVG / Next.js / Nuxt format tabs, then numbered steps `01 install` (dark `$ npx pphat add icon <name> -f <format>` with copy), `02 source` and `03 usage`. Steps 02 and 03 are dark code panes with a filename, a language tag, `save` and copy. The footer holds the file name and an inverted `download .svg|.tsx|.vue` button, plus `close` on mobile.
- The CLI now reads `pphat add icon … -f svg|nextjs|nuxtjs` (it was `pphatdev add-icon`). There are no traffic-light dots, glows or rounded pills.

### Icon SEO and detail pages
- **`/icons/[name]`** (`src/app/icons/[name]/page.tsx`): one static page per registry icon (`generateStaticParams`, `dynamicParams = false`), built from `src/lib/icons.ts` (cached index and SVG fetches; the display title comes from the SVG's `<title>`).
  - **Metadata:** a `"{Title} icon: SVG, React & Vue"` title, a description naming the install command, keywords, a canonical URL, and Open Graph and Twitter tags.
  - **Structured data:** JSON-LD `BreadcrumbList` and `ImageObject` (MIT license, creator, a trademark note for brands).
  - **Layout:** a breadcrumb; a dark stage with the icon on an artboard, real 16–64px sizes (icons dead centre, px label pinned to the bottom), then a **surfaces** row: the 32px icon on `#FAFAFA` light, `#D4D4D8` gray, `#3F3F46` slate and the icon's own **brand color** (or `#037D5A` registry green when unknown). It is laid out as palette cards under a `surfaces / fitted ink · min 3:1` header (2×2 on mobile). Each card has a swatch with the 44px icon and its name, then a dark caption with the hex, an ink chip (`brand`/`mono`) and the contrast ratio, green ✓ when it passes. **Fit color:** brand colors come from the Simple Icons dataset (`simple-icons@16`, CC0; slug aliases for html, nextjs, nodejs and others), so every icon except `csharp` and `kfemeetup` has one. `fitInk()` uses the brand color wherever it clears WCAG 3:1 against the background, and otherwise falls back to near-black or near-white, whichever contrasts more. The stage preview, size row and OG image use the same rule on the dark stage, and the spec sheet shows a `color` readout with a swatch. Brand-green accents on the stage: `//` and viewBox values, faint green keylines, a green dashed artboard with green brackets and a `128 × 128` label; a spec sheet (name, set, format, license); `01 install` commands for each format (copyable); a `download .svg` button and a "customize in studio" link; `02 source` (raw SVG) and `03 usage` (Next.js, Nuxt, HTML) code blocks; and "More icons", 12 alphabetical neighbours as links.
  - **Rendering:** icons render as `<img>` data URIs, so the server never injects SVG markup and the alt text is indexable.
- **Share images**: `opengraph-image.tsx` per icon, a dark 1200×630 card with the icon on a bracketed artboard, its title, the set and the `npx pphat add icon` command. `public/_headers` serves the extensionless files as `image/png`.
- **`/icons`**: `generateMetadata` with the live icon count, a canonical URL and keywords. JSON-LD `CollectionPage`, `ItemList` (every icon page) and `BreadcrumbList`. A server-rendered **A–Z index** section (`IconIndex.tsx`, `#index`) with letter jump links lists every icon as a plain link, because the interactive grid renders on the client.
- **Sitemap** lists every `/icons/[name]`. The icon popup header has a `page ↗` link to the icon's page. The nav stays docked left on all `/icons/*` pages.

---

## 🖥️ 4. Playground Workbench (`InteractivePlayground.tsx`)

The home Playground section (`id="playground"`) uses the same tech style as Quickstart and Features: a `// playground` label, a plain h2 ("Tune an icon, take the code"), a two-cell readout (`registry` icon count, `output` file extension), then one bracketed **workbench** panel. Square corners, hairline borders, mono uppercase labels, and almost no brand green (only the "ready" status light).

### A. Layout
- **Title strip**: `WORKBENCH / icons/<category>/<name>` path plus a ready/loading status light.
- **Full width**: the header stays in the 72rem container, but the workbench spans the page with `px-4`/`sm:px-6`, and `dock:px-24` (96px) on rail screens so it clears the right nav rail.
- **Three panes** (`lg:grid-cols-[240px_1fr_280px]`, `xl:grid-cols-[280px_1fr_320px]`; stacked on mobile):
  - **Library**: a `/ search icons` input, then up to 40 matching registry icons as rows (list 480px tall) (glyph, name, `br`/`rg` tag). The selected row gets a muted fill and a left bar. Glyphs prefetch for the first 14 results. Footer shows `shown / matches` and an `all icons →` link. On mobile the list scrolls sideways.
  - **Stage**: always dark (`dark` class, `bg-code`). The toolbar shows the zoom (the icon is drawn up to 224px, at most 8×), `pixels` and `keylines` toggles, and a CAD / checker switch. **Rulers** on the top and left edges measure the artboard in icon pixels: the artboard span is shaded, with a tick per pixel (every 2px when zoomed below 3×) and numbers every 4px (8px above 24px). Dashed crosshairs run through the artboard center. Two corner label blocks show `viewBox` (rounded to one decimal) and `scale` (`1px → 3.5px`) on the left, and category, name and `rotate` on the right. The artboard has corner brackets, a `W × H` tag below it, an optional **pixel grid** (one cell per real pixel; on by default) and optional **keylines** (dashed circle and square plus diagonals). A docked **preview row** under the canvas has five cells with the icon at its real 16/24/32/48/64px (click to pick; the selected one gets a top bar), a `light` cell (24px on `#f4f6f8`) and an `in ui` cell (16px inside a button with the icon name). A footer readout shows `W`, `H`, `R` and `FILL`.
  - **Inspector**: numbered groups `[01] size` (16–64), `[02] rotate` (0/90/180/270), `[03] color` (current + 5 swatches), `[04] format` (Next.js / Nuxt / SVG), each a square segmented control with its value on the right. Footer has `reset` and the category.
- **Output** (full width, dark): a file tab (`<name>.<ext>`), line count and copy button, the highlighted code (max 16rem tall, scrolls), and a `$ pphat add-icon <name> -f <format>` command with a copy button.

---

## ⚡ 5. Real-Time Dynamic Code Generation

`icons.pphat.me` generates live code output matching the active state:

1. **PascalCase Naming**: Converts hyphenated icon identifiers (`arrow-right`) to component names (`ArrowRightIcon`).
2. **Inner Vector Path Injection**: Injects exact `<path>`, `<circle>`, or `<polygon>` SVG elements per selected icon.
3. **Dynamic Attributes**: Automatically updates `width`, `height`, `color`, `strokeWidth`, and transform rotation attributes (`style={{ transform: 'rotate(90deg)' }}`).

---

## 📘 5b. FAQ as a Technology Handbook (`FaqSection.tsx`)

The home FAQ (`id="faq"`) reads like a technical manual, in the same square, hairline, mono-label style as the other home sections, with almost no brand green.
- **Side rulers (`SideRulers.tsx`)**: the same numbered rulers as the hero backdrop run down both side edges: a tick every 24px, and every 96px a longer tick with a 4-digit pixel label (`0096`, `0192`, …), all in `--muted-foreground` at 30%. Labels hide below `md`. The component is reusable in any `relative` section; with `edges="ends"` it runs along the top and bottom edges instead (measuring left to right), as on the Features (`// capabilities`, `id="capabilities"`) section.
- **Left, sticky on desktop (`lg:top-24`)**: a `// handbook` label, the h2 "The registry handbook", and a short intro. Below it, a bracketed **contents** panel lists each entry as `01 Install ······ setup` (number, short title, dotted leader, category tag), with an `NN / NN open` counter. Clicking an entry opens it and scrolls to it. The panel's footer reads `rev v1.5.1` (from the package), `license MIT` and `entries 05`. Under it, an `appendix · full FAQ →` link goes to `/faq`.
- **Right**: one bracketed list of numbered entries. Each row shows `NN`, the question, its category tag, and a square `+` / `−` toggle. An open entry gets a muted fill and a left bar. Its answer shows inline code chips and a dark **reference block** (`ref NN`) with either shell commands (`$ …`), HTTP sources (`GET …`), or a small spec table (flags → file types → targets; license/account/API key). Entries open and close with a grid-rows height transition; all are open by default.

## 📗 5c. Docs as a Technical Manual (`/docs`, `DocsSidebar.tsx`, `docs/[[...slug]]/page.tsx`)

The nav stays docked on the left rail on all `/docs/*` pages (like `/icons`). On dock screens the page starts under where the top bar was (`dock:-mt-24`), and the sticky columns pin at `top-8`. Three columns across the **full width** (`px-4 sm:px-6 dock:px-24`, like the home playground), with side rulers (`SideRulers`). The old ambient glows, traffic-light dots and rounded pills are gone.
- **Landing hero (`DocsHero.tsx`, `/docs` only)**: sits above the article.
  - **Spec sheet:** a `// manual · v1.5.1` label, the page's only h1 "Documentation" (the MDX `# Introduction` drops to an h2 there), and a one-line intro.
  - **Readouts:** a bracketed strip with `sections`, `pages`, `read` (total minutes across all pages) and `version`.
  - **Quickstart:** a dark box (`InstallSwitch.tsx`) with an npm / pnpm / bun switch over a copyable `pphat init`.
  - **Links:** `start with installation →` and `cli reference →`.
- **Gutter ruler**: from `md` up, a single ruler (`SideRulers edges="left"`) runs down the gap between the contents and the article.
- **Contents (left, sticky, `w-60`)**: a `$ find docs… ⌘K` trigger for the command palette, then one bracketed hairline panel. Sections are numbered `01`–`04` with dashed rules, and entries are numbered `01.1`, `01.2`… The current page is bold on `bg-muted/50`, with a green edge bar and a green index. Below `md` the panel folds into a `contents · {page} +/−` toggle.
- **Article (center, fills the space between the rails, capped at `max-w-5xl` and centered)**:
  - **Header:** a dashed header strip with a breadcrumb (`docs / icons / usage`), `N min read`, `rev YYYY-MM-DD` and `edit ↗` (GitHub source of the .mdx). Then the `// 02.1 · Icons` label and a large h1.
  - **Headings:** h2s are auto-numbered (`01`, `02`… via a CSS counter), sit on a hairline rule, and get anchor ids with a hover `#` link. h3s are anchored too.
  - **Text styles:** links are underlined in brand green. Blockquotes are `note` callouts with a green left edge. Bullet lists use short dashes, and ordered lists use mono `01` counters.
  - **Code and tables:** inline code has square hairline chips. Tables have hairline cells and a mono uppercase header.
  - **Commands and code blocks:** `CopyCode` is a full-width dark `$ command` line with a copy cell. Code fences (`DocsPre`) are dark blocks with a language label and a `copy` cell.
  - **Footer:** a bracketed two-cell `← previous / next →` pager.
- **On this page (right, `xl` only, sticky, `w-60`)**: `DocsToc` lists the article's h2 and h3. The one you're reading gets a green edge bar. It shows a read-progress percent and bar, and ends with a `back to top ↑` link.

## 📰 5d. Blog as a Release Log (`/blog`, `BlogLog.tsx`, `BlogHeader.tsx`)

The nav stays docked on the left rail on `/blog/*`. The layout is `max-w-6xl` with side rulers, and the old glows and pill badges are gone.
- **Header (`BlogHeader`)**: an optional breadcrumb, a `// log` label, a big h1, the intro, and a bracketed readout strip on the index (`entries`, `releases`, `current v1.5.1`, `updated`).
- **Category tabs (`BlogTabs`)**: one bracketed hairline bar with All / Release notes / … and their counts. The active tab is inverted, and an `rss` cell sits at the end.
- **Featured (`FeaturedPost`)**: the newest post as a bracketed lead entry. A date column (`latest`, ISO date, `// category`, version chip) sits beside a large title, the excerpt, `#tags` and a green-ruled `read →`.
- **Log (`PostLog`)**: the remaining posts as a git-log timeline under an `earlier ── N entries` rule. Each entry has a right-aligned ISO date and `#002`-style index, a vertical spine with square nodes (green on hover), then category + version chip, the title (green underline on hover), a two-line excerpt and tags. Category pages use the same log.
- **Post page**: a ruler (`SideRulers edges="left"`) runs down the article's left edge from `md`. Posts use the same article system as the docs (`src/components/mdx/components.tsx`, shared via `makeComponents(idMaker())`), so posts get numbered, anchored h2s, dark code blocks, note callouts and hairline tables.
  - **Header:** a dashed strip (`blog / release / v1-5-1 · date`), then `// Release notes` with a version chip, the h1 and the excerpt as the lead.
  - **Meta:** a bracketed meta strip (`published`, `read`, `author`, `filed`) and `#tags`.
  - **End of article:** a dashed `// follow releases · rss feed ↗ · read the docs →` line, then a bracketed `← newer / older →` pager with dates.
  - **Right rail (`xl`):** a `share` panel with the URL and a copy button, then the `on this page` contents with read progress (`DocsToc`).
- Removed: `BlogCard`, `CategoryFilter`, `MdxContent` (replaced by the above).

## 🌐 6. Footer (`Footer.tsx`)

A site-wide footer in the home page's tech style: square, hairline borders, mono uppercase labels, almost no brand green (one status square).
- **Closing command**: an `// eof` label, "Start with one command." and a dark `$ npx pphat init` field with a copy button (shows `OK` for 2s). On the right: a solid "Read the docs →" button and an outlined GitHub button.
- **Link grid**: a bracketed hairline grid (`gap-px bg-border`) of three cells, each with a numbered dashed header:
  - `[01] site`: Icons, Docs, Blog, FAQ (internal arrows).
  - `[02] source`: npm package, Registry CLI, Icons and Components repos (diagonal external arrows; repo slugs shown on `xl`).
  - `[03] created by`: the author card (avatar with corner brackets, grayscale until hover; **PPhat**, "Senior Front End Developer", `pphat.me ↗`), linking to pphat.me with `rel="author"`. The screen-reader-only full name is kept.
- **Status strip**: `■ @pphatdev/registry · rev v1.5.1 · license MIT`, and `© <year> PPhat` on the right. The version comes from the package.
- **Wordmark**: a large solid `PPHAT.ME` (mono, filled with `--muted`, clamp 4–18rem) along the bottom edge, partly cropped.
- **Back to top (`ScrollToTop.tsx`)**: fixed at the bottom-right, the same 48px width and always-dark glass as the nav rail, with corner brackets. It holds an arrow (lifts on hover), a divider, and a mono readout of the scroll position (`037` over `TOP`). A 2px bar on its left edge fills with brand green as you scroll. It fades and rises in after 400px of scroll.
