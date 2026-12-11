---
name: nuxt-development
description: Build and extend Nuxt 4 applications with Vue 3 Composition API, TypeScript, Tailwind CSS and Nitro server routes - the app/ directory layout, typed composables, validated API endpoints, runtime config for secrets, caching and Cloudflare Workers deployment. Use when creating a Nuxt project, adding pages, components, composables or server API routes, or reviewing Nuxt code.
license: MIT
metadata:
  version: "1.1.0"
  author: Nheb Panha
  category: Web Development
  tags: nuxt, vue, typescript, tailwind, nitro, cloudflare
---

# Nuxt 4 development

Ship Nuxt 4 apps that are typed end to end, keep secrets on the server, and stay fast. Follow
the project's existing conventions first; these are the defaults when there are none.

## When to use

- Creating a Nuxt 4 project or adding pages, layouts, components or composables.
- Adding a server API route (`server/api/**`) or a Nitro plugin/middleware.
- Moving data fetching, auth or secrets between client and server.
- Reviewing a Nuxt codebase for structure, performance or security.

## Project layout (Nuxt 4)

```text
app/
  app.vue  layouts/  pages/  components/  composables/  plugins/  assets/
server/
  api/        # file-based routes: users/[id].get.ts -> GET /api/users/:id
  routes/     # non-/api routes (sitemap.xml.ts, robots.txt.ts)
  middleware/ # runs on every request
  plugins/    # Nitro plugins (hooks)
  utils/      # auto-imported server helpers
shared/       # code used by both app/ and server/ (#shared alias)
public/       # served as-is
nuxt.config.ts
```

## Workflow

1. **Inspect** `nuxt.config.ts` (modules, `ssr`, Nitro preset, runtimeConfig) and an existing
   page and API route. Match their patterns.
2. **Types first.** Put request/response types in `shared/` so pages and server routes share them.
3. **Server route:** validate input, call a `server/utils` helper, return a typed object.
4. **Composable:** wrap the fetch (`useFetch` / `$fetch`) and expose typed reactive state.
5. **Page/component:** compose UI from small components; handle loading, empty and error states.
6. **Verify:** `npx nuxi typecheck`, run the app, test the route with real requests.

## Rules

- **Composition API + `<script setup lang="ts">`** everywhere. Props and emits typed with
  `defineProps<...>()` / `defineEmits<...>()`.
- **Secrets only in `runtimeConfig`** (server). Anything under `runtimeConfig.public` ships to
  the browser. Set them with `NUXT_*` environment variables, never commit `.env`.
- **Validate every input** on the server (`getQuery`, `readBody`, `getRouterParam`): check types,
  lengths and patterns; reject with `createError({ statusCode: 400, message })`.
- **Errors:** throw `createError` with a status and a message safe to show; log details server-side.
- **Data fetching:** `useFetch`/`useAsyncData` with a stable `key` for SSR pages; `$fetch` in
  event handlers. Avoid fetching in `onMounted` when SSR is on.
- **State:** `useState` for small shared state; Pinia only when state is large or has many actions.
- **Auto-imports** are fine for Vue/Nuxt APIs; import your own types explicitly for clarity.
- **Never render user HTML with `v-html`** unless it was sanitized or escaped on the server.
- **Accessibility:** semantic elements, labels for inputs, `aria-*` on icon-only buttons,
  visible focus states.

## Server route example

```ts
// server/api/projects/index.get.ts
import { z } from 'zod'

const Query = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
})

export default defineEventHandler(async (event) => {
  const parsed = Query.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Invalid query.' })
  const { q, page } = parsed.data
  const { items, total } = await listProjects({ q, page, pageSize: 20 })
  setHeader(event, 'cache-control', 'public, max-age=60')
  return { items, total, page }
})
```

Without a validation library, write a small typed reader instead; the point is that every field
is checked before use.

## Caching

- Public GET endpoints: `cache-control: public, max-age=60` or `defineCachedEventHandler` with a
  short `maxAge` and `swr: true`.
- Per-request expensive work (remote APIs): `defineCachedFunction` keyed by input.
- Never cache responses that depend on the user's session.

## Cloudflare Workers deployment

- `nitro.preset: 'cloudflare_module'` and a `wrangler.jsonc` with `main: ./.output/server/index.mjs`
  and `assets.directory: ./.output/public`.
- Set secrets in the dashboard or with `wrangler secret put NUXT_MY_SECRET`.
- Avoid Node-only APIs on the server unless `nodejs_compat` is enabled; prefer Web APIs
  (`fetch`, `crypto.subtle`, `Response`, streams).

## Done when

- `nuxi typecheck` passes and the page works with JavaScript disabled where SSR is on.
- API routes reject bad input with 4xx and never leak stack traces or secrets.
- Lighthouse performance and accessibility >= 90 on the changed pages.
