import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  modules: ['@nuxtjs/tailwindcss', '@nuxt/icon'],
  ssr: false,
  css: ['~/assets/css/main.css'],
  // Cloudflare Workers with Static Assets (the `env.ASSETS` binding). The older `cloudflare`
  // preset targets Workers Sites and imports `__STATIC_CONTENT_MANIFEST`, which fails to deploy.
  nitro: {
    preset: 'cloudflare_module',
    // The agent skills (agent/*.md) ship inside the server bundle and are served on
    // skill.<domain> when the database isn't set up: see server/utils/skillRegistry.ts.
    // (The docs on doc.<domain> come only from /admin -> Docs: see server/utils/docs.ts.)
    serverAssets: [
      { baseName: 'agent', dir: fileURLToPath(new URL('./agent', import.meta.url)) },
    ],
  },
  routeRules: {
    // Security headers on every page and API response (static files in /_nuxt and public/ are
    // served before Nitro and don't get them). The CSP only limits framing, plugins, <base> and
    // form targets: scripts, styles and images are not restricted, so nothing on the site breaks.
    //   frame-ancestors / X-Frame-Options: no other site can load /admin in a hidden frame (clickjacking).
    //   HSTS: browsers use https only (every host is served by this Worker over https).
    '/**': {
      headers: {
        'content-security-policy': "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
        'x-frame-options': 'SAMEORIGIN',
        'strict-transport-security': 'max-age=31536000',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      },
    },
    // The registry's public JSON can be read by other tools and sites.
    '/api/registry': { cors: true, headers: { 'access-control-allow-methods': 'GET' } },
    '/api/**': { headers: { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' } },
  },
  runtimeConfig: {
    // Server-only secrets. Never put these under `public`: everything in `public` ships to the browser.
    openaiApiKey: '',
    openaiModel: '',
    geminiApiKey: '',
    // Cloudflare Workers AI model for the chat, e.g. @cf/google/gemma-4-26b-a4b-it (cheaper).
    // Optional: defaults in server/utils/workersAi.ts. Not a secret (no key needed).
    workersAiModel: '',
    supabaseServiceRoleKey: '',
    // Skills registry (SKILLS_REGISTRY.md). Optional GitHub token: read access avoids the anonymous
    // API limit for update checks; "Contents: read and write" lets /admin publish skills to the repo.
    githubToken: '',
    // Secret of the skills repository's push webhook (POST /api/github/webhook).
    githubWebhookSecret: '',
    public: {
      supabaseUrl: '',
      supabaseAnonKey: '',
      // Canonical English origin, e.g. https://example.com (Khmer is then https://km.example.com).
      // Optional: without it the request's own host is used. Set NUXT_PUBLIC_SITE_URL in production.
      siteUrl: '',
      // Public GitHub repository with the installable skills ("owner/name"; "off" to disable) and its branch.
      // Defaults: shared/registry.ts (DEFAULT_SKILLS_REPO, DEFAULT_SKILLS_BRANCH).
      skillsRepo: '',
      skillsBranch: '',
      // Seasonal logo decorations (components/SeasonalLogo.vue, shared/seasonal.ts):
      // "auto" decorates during the season's dates (Christmas: 1 Dec - 6 Jan), "christmas" forces it, "off" disables.
      seasonalLogo: 'auto',
    }
  },
  app: {
    head: {
      // lang, title, description, og:*, canonical and hreflang depend on the domain
      // (example.com = en, km.example.com = km): see server/plugins/localeHead.ts and app/app.vue.
      meta: [
        { name: 'theme-color', content: '#030712' },
        { property: 'og:type', content: 'website' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/logo_test.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap'
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&display=block'
        }
      ],
      script: [
        {
          // Apply the saved/system theme before first paint to avoid a light-mode flash.
          // "?og-capture" is the link-preview screenshot (server/routes/_og.jpg.ts): dark theme, and every
          // matchMedia('(prefers-reduced-motion: reduce)') check answers yes, so the capture is the settled
          // page with the portrait clear (main.css stills the CSS motion under html.og-capture).
          innerHTML:
            "try{var d=document.documentElement;if(/[?&]og-capture(?:[=&]|$)/.test(location.search)){d.classList.add('dark','og-capture');var m=window.matchMedia.bind(window);window.matchMedia=function(q){var r=m(q);if(/prefers-reduced-motion:\\s*reduce/.test(q))Object.defineProperty(r,'matches',{value:true});return r}}else{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))d.classList.add('dark')}}catch(e){}",
          tagPosition: 'head'
        }
      ]
    }
  }
})
