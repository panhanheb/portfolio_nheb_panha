<!-- 🔥 Animated Header -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:2575fc,100:6a11cb&height=180&section=header&text=Nheb%20Panha&fontSize=44&fontColor=ffffff&desc=Flutter%20%26%20Full-Stack%20Developer&descAlignY=62&descSize=18" width="100%"/>

## 👨‍💻 About Me

Hello! I'm **Nheb Panha**, a Flutter & full-stack developer based in **Phnom Penh, Cambodia (UTC+7)**.
I build cross-platform mobile apps and web platforms end to end, from the database and APIs to a polished interface.

* 📱 Cross-platform mobile apps with **Flutter**
* 🌐 Modern web apps with **Nuxt & Vue**
* 🗄️ Backends and data with **Laravel, Supabase & PostgreSQL**
* 🧮 An accounting background that brings care for data accuracy

✅ Available for freelance and full-time roles.

---

## 🛠️ Tech Stack

![Flutter](https://img.shields.io/badge/Flutter-02569B?style=for-the-badge&logo=flutter&logoColor=white)
![Dart](https://img.shields.io/badge/Dart-0175C2?style=for-the-badge&logo=dart&logoColor=white)
![Nuxt](https://img.shields.io/badge/Nuxt-00DC82?style=for-the-badge&logo=nuxtdotjs&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-4FC08D?style=for-the-badge&logo=vue.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-FF2D20?style=for-the-badge&logo=laravel&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)

---

## 🚀 Projects

### 🛒 RED ANT Express (E-Commerce)

* Customer shopping app for the RED ANT Express platform
* Browse products, cart, checkout and order tracking through to delivery
* Built with Flutter & Dart

### 🏪 RED ANT Merchant (Merchant App)

* Seller app for RED ANT Express
* Manage products and incoming orders, and prepare each order for delivery
* Built with Flutter & Dart

### 🛵 RED ANT Driver (Delivery App)

* Driver app for RED ANT Express orders
* Accept delivery jobs, pick up from merchants and update each order through to drop-off
* Built with Flutter & Dart

### 📱 E-Shop Native (E-Commerce)

* Native mobile shopping app for Android and iOS
* Product browsing, cart and checkout
* Built with Kotlin & Swift

---

## 🌐 About This Portfolio Site

This repository is my portfolio website.

* ⚡ **Nuxt 4 + Vue 3 + Tailwind CSS**, clean light/dark design
* 🤖 **AI assistant** chat that answers from the live portfolio (Supabase, edited in Admin), with Cloudflare Workers AI and no API key needed; OpenAI or Gemini answer first when their key is set, and built-in answers are the last fallback
* 📬 **Contact form** that saves to Supabase (read it in Admin → Messages)
* ☁️ Deployed on **Cloudflare Workers** (static assets + server API)
* 🧩 **Skills Registry** on `skill.` + domain: browse, search and install Agent Skills for Claude Code, Codex, Cursor and more, with the [`panha-skills`](packages/cli/README.md) CLI (`npx panha-skills add nuxt-development`). Skills live in a GitHub repository ([packages/nhebpanha-skills](packages/nhebpanha-skills/README.md)); architecture, setup and deployment are in [SKILLS_REGISTRY.md](SKILLS_REGISTRY.md)
* 📚 **Panha Docs** on `doc.` + domain: my developer documentation (Flutter, Laravel, Nuxt, Dart, C++, SQL, PostgreSQL, Supabase, Git, Docker) with search, a table of contents and related pages. Topics and pages are written and published in **Admin → Docs** once the docs tables exist (section 13 of `supabase_schema.sql`); how to write them is in [DOCS.md](DOCS.md)
* 🔒 All API keys stay on the server, never in the browser

### 📁 Project Structure

```text
app/
  components/        # Header, Hero, About, Timeline, Portfolio, Skills, Blog, Contact, Footer, Chat
  composables/       # useSupabase (projects & articles data), useScrollAnimate
  assets/css/        # design tokens and shared styles
  pages/skills/      # Skills Registry pages (served at the root of skill.<domain>)
  pages/docs/        # docs site pages (served at the root of doc.<domain>; content from Admin → Docs)
server/api/
  chat.post.ts       # AI chat endpoint (OpenAI -> Gemini -> Workers AI -> built-in answers)
  contact.post.ts    # contact form endpoint (saves to Supabase)
  skills/ registry/  # Skills Registry API (see SKILLS_REGISTRY.md)
  docs/              # docs site API: index, pages, search
shared/              # code shared by the site and the CLI (skill format, safe paths, agents)
packages/
  cli/               # panha-skills, the npm CLI
  nhebpanha-skills/  # contents of the GitHub skills repository
tests/               # vitest suite
public/              # images, logo, robots.txt
supabase_schema.sql  # database tables and policies
wrangler.jsonc       # Cloudflare Workers config
role_flutter.md      # spec for rebuilding this site in Flutter
```

Most content (projects, articles) lives in `app/composables/useSupabase.ts`; experience is in `app/components/WorkTimeline.vue`.

## SEO and structured data

The portfolio identity and stable Schema.org entity IDs live in `shared/personalIdentity.ts`. `server/plugins/localeHead.ts` adds JSON-LD in a Nitro render hook, so crawlers receive it in the first HTML response; it does not depend on client-side mounting. The shared graph builder and safe JSON serializer are in `shared/structuredData.ts`.

The English and Khmer portfolio routes use the same Person and WebSite IDs. The home page describes the person, projects, technical skills and blog posts; `/about` uses `ProfilePage`; `/services` uses a service list. The skills site describes published skills and its CLI source package, and the docs site describes published guides. Breadcrumbs are included on secondary and detail pages. `sameAs` lists the public GitHub profile linked from the site.

Canonical URLs and English/Khmer `hreflang` continue to come from `server/plugins/localeHead.ts`. The portfolio sitemap includes both language versions of `/`, `/about` and `/services`; the skills and docs hosts publish their own sitemaps. `robots.txt` allows Googlebot, Bingbot and OAI-SearchBot to crawl public pages and blocks `/admin` (and the skills dashboard).

### Link previews

When a link is shared (Telegram, Facebook, LinkedIn, X, WhatsApp), the preview image is a live screenshot of that page. Each public page's `og:image` is `/_og.jpg?path=<page>` on its own domain. `server/routes/_og.jpg.ts` takes a 1200×630 screenshot of the page with [Cloudflare Browser Run](https://developers.cloudflare.com/browser-run/) (the `BROWSER` binding in `wrangler.jsonc`) and caches it for a day. The page is loaded with `?og-capture`, which the head script in `nuxt.config.ts` renders dark, without motion and with the portrait clear.

A skill or docs topic with a cover image set in the admin uses that image instead. Private and unknown pages use the fixed screenshots in `public/image/og/`, and so does any page whose screenshot can't be taken: under `npm run dev` (no browser binding), when the plan's browser time is used up (10 minutes a day on Workers Free), or when a screenshot takes longer than 8 seconds. A slow screenshot still finishes and is cached for the next request.

Apps cache a link's preview. After a change, refresh it with Telegram's `@WebpageBot`, Facebook's [Sharing Debugger](https://developers.facebook.com/tools/debug/) or LinkedIn's [Post Inspector](https://www.linkedin.com/post-inspector/).

Validate the deployment after a release:

1. Open `https://nhebpanha.cyou/` and `https://km.nhebpanha.cyou/` in the [Schema.org Validator](https://validator.schema.org/) and confirm Person and WebSite are detected on both, with ProfilePage on `/about`.
2. Use `view-source:` or `curl -A Googlebot https://nhebpanha.cyou/` to confirm `application/ld+json` is present in the initial HTML. Repeat with `Bingbot` and `OAI-SearchBot` user agents.
3. Check `https://nhebpanha.cyou/robots.txt`, `https://nhebpanha.cyou/sitemap.xml`, and the equivalent `km.` URLs. Confirm the sitemap has matching `en`, `km` and `x-default` alternates for each public portfolio route.
4. Run `npm run typecheck`, `npm test` and `npm run build` before publishing. This repository currently has no lint script or ESLint configuration.

---

## ⚙️ Setup

Requires **Node.js 22 or newer**.

```bash
npm install
cp .env.example .env   # then fill in your keys
npm run dev            # http://localhost:3000
```

### 🔑 Environment Variables

| Variable | Purpose |
| --- | --- |
| `NUXT_GEMINI_API_KEY` | Google Gemini key for the AI chat (optional; on Cloudflare the chat uses Workers AI without a key) |
| `NUXT_OPENAI_API_KEY`, `NUXT_OPENAI_MODEL` | OpenAI key and model for the AI chat (optional, answers first when set) |
| `NUXT_WORKERS_AI_MODEL` | Workers AI model for the chat (optional; default SEA-LION v4, `@cf/google/gemma-4-26b-a4b-it` is about 3× cheaper). Workers AI runs only on Cloudflare, not under `npm run dev` |
| `NUXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public (anon) key |
| `NUXT_SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server only) |
| `NUXT_PUBLIC_SITE_URL` | Canonical English origin, e.g. `https://nhebpanha.cyou` (optional in development) |
| `NUXT_PUBLIC_SKILLS_REPO` | GitHub repository with the installable skills (default `panhanheb/myskill`, `off` to disable) |
| `NUXT_PUBLIC_SKILLS_BRANCH` | Its branch (default `main`) |
| `NUXT_PUBLIC_SEASONAL_LOGO` | Seasonal logo decorations: `auto` (default, Christmas from 1 Dec to 6 Jan), `christmas` (always), `off` |
| `NUXT_GITHUB_TOKEN` | Optional fine-grained token for that repository: read avoids GitHub's anonymous limit, write lets Admin publish skills (server only) |
| `NUXT_GITHUB_WEBHOOK_SECRET` | Secret of the skills repository's push webhook (server only) |

Never commit `.env`. For the database, run `supabase_schema.sql` in the Supabase SQL editor.

```bash
npm test               # unit and end-to-end tests (registry, GitHub reader, CLI)
npm run typecheck
```

### ☁️ Deploy (Cloudflare Workers)

```bash
npm run build          # builds with the cloudflare-module preset
npx wrangler deploy    # deploys the "panha" Worker
```

Cloudflare also builds and deploys automatically on every push to `main` (build command `npm run build`, deploy command `npx wrangler deploy`).
Add the environment variables above under **Worker → Settings → Variables and Secrets**.
The Worker answers on every domain listed in `wrangler.jsonc` (`routes`): the portfolio, `km.`, `skill.` and `doc.`. Cloudflare creates the DNS records for custom domains on deploy, so the zone must be on the same Cloudflare account.
Each page has one address: `www.nhebpanha.cyou` and plain `http://` requests get a permanent redirect (301) to `https://nhebpanha.cyou` or the same subdomain over https (`server/middleware/canonicalHost.ts`). The `www` route in `wrangler.jsonc` only brings www requests to the Worker. Static files (images, `/_nuxt/`) are served before that middleware and stay reachable on www; a Cloudflare Redirect Rule would cover them too.
The `browser` binding (link-preview screenshots) needs no setup beyond `wrangler.jsonc`, but its `quickAction()` needs a `compatibility_date` of 2026-03-24 or later. Keep the date at least there.

---

## 📊 GitHub Stats

<p align="center">
  <img src="https://github-readme-stats.vercel.app/api?username=panhanheb&show_icons=true&theme=tokyonight" />
</p>

---

## 👀 Visitor Counter

<p align="center">
  <img src="https://komarev.com/ghpvc/?username=panhanheb&style=for-the-badge&color=blue" />
</p>

---

## 📫 Contact Me

* 📧 Email: [nhebpanha78@gmail.com](mailto:nhebpanha78@gmail.com)
* 🐙 GitHub: [github.com/panhanheb](https://github.com/panhanheb)
* ✈️ Telegram: [@panhanheb](https://t.me/panhanheb)
* 💼 LinkedIn: https://linkedin.com/in/nhebpanha
* 🌍 Portfolio: https://nheb-panha.vercel.app/

---

## ⭐ Support

If you like this project, give it a ⭐ on GitHub!

---

<!-- 🔻 Footer -->

## AI Content Discovery (`/llms.txt` & `/llms-full.txt`)

The portfolio exposes `/llms.txt` and `/llms-full.txt` as Nitro server routes (`server/routes/llms.txt.ts` and `server/routes/llms-full.txt.ts`) returning `text/plain; charset=utf-8` Markdown. Content is generated dynamically from `shared/personalIdentity.ts`, `getPortfolioContext()`, `loadRegistry()`, and `loadDocs()`, supporting both English (`nhebpanha.cyou`) and Khmer (`km.nhebpanha.cyou`) domains while excluding private routes (`/admin`, `/dashboard`) and unlisted items.

### Maintenance & Validation

- **Unit tests:** `npx vitest run tests/llms.test.ts`
- **Production build:** `npm run build`
- **Local verification:** Start the dev server (`npm run dev`) or preview (`npm run preview`) and verify HTTP `200` and `text/plain; charset=utf-8` on `/llms.txt` and `/llms-full.txt`.

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:2575fc,100:6a11cb&height=120&section=footer" width="100%"/>
