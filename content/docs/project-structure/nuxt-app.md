---
title: Nuxt app
summary: The folders of a Nuxt 4 project (app/, server/, shared/ and public/), auto-imports and where server-only secrets belong.
---

A Nuxt 4 project keeps browser code and server code in separate folders: the Vue app lives in
`app/`, the Nitro server in `server/`, and code that both need sits in `shared/`. This split is what
lets you keep secrets on the server while sharing types and validation with the browser. This site
is built the same way: a Nuxt 4 app on Cloudflare Workers with Supabase, whose `shared/` folder holds
the Markdown renderer used by both the server and the admin editor. For an introduction to Nuxt
itself, see [Nuxt](/nuxt/introduction).

## The folder tree

```text
<your-project>/
  app/
    app.vue              # root component
    app.config.ts        # public settings bundled with the app (optional)
    error.vue            # error page (optional)
    assets/              # CSS, fonts and images processed by the build
    components/          # Vue components, auto-imported
    composables/         # useSomething() functions, auto-imported
    layouts/             # page shells: default.vue and others
    middleware/          # route middleware, runs before navigation
    pages/               # file-based routes
    plugins/             # run when the Vue app is created
    utils/               # helper functions, auto-imported
  server/
    api/                 # endpoints under /api
    routes/              # endpoints without the /api prefix
    middleware/          # runs on every server request
    plugins/             # Nitro plugins: startup code and hooks
    utils/               # server helpers, auto-imported in server/
  shared/
    types/               # types used by app/ and server/, auto-imported
    utils/               # pure functions used by both, auto-imported
  public/                # served as-is: favicon.ico, images
  tests/
  nuxt.config.ts
  package.json
  .env.example
```

Nuxt also generates `.nuxt/` (types and build files) and `.output/` (the production build). Both are
in `.gitignore`; never edit them by hand.

Files in `app/pages/` become routes, and files in `server/api/` and `server/routes/` become
endpoints, named after their path:

| File | Serves |
| --- | --- |
| `app/pages/index.vue` | `/` |
| `app/pages/projects/index.vue` | `/projects` |
| `app/pages/projects/[slug].vue` | `/projects/:slug` |
| `server/api/projects/index.get.ts` | `GET /api/projects` |
| `server/api/projects/[id].patch.ts` | `PATCH /api/projects/:id` |
| `server/routes/sitemap.xml.ts` | `/sitemap.xml` |

## app/: the Vue app

Everything in `app/` ships to the browser. With server-side rendering on, the same code also runs on
the server to render the first page, but treat it as public.

- **Pages** stay thin: they read route params, call a composable and arrange components.
- **Components** are grouped by feature, such as `components/projects/Card.vue`, and are named after
  their path: `<ProjectsCard>`.
- **Composables** wrap data fetching and shared state, and return typed, reactive values.
- **Layouts** hold what pages share: header, footer, navigation.
- **Route middleware** in `app/middleware/` guards pages, for example redirecting signed-out users.
  It runs in the router and is not a security boundary: the server must check again.

## server/: the Nitro server

`server/` is the only place that may hold secrets, call privileged APIs or use the Supabase secret
key. Keep route handlers short: validate the input, call a helper from `server/utils/`, return a
typed object. How to write them is covered in [Server routes](/nuxt/server-routes).

```ts
// server/utils/projects.ts: auto-imported in every server file
export async function listProjects(page: number) {
  ...
}

// server/api/projects/index.get.ts
export default defineEventHandler(async (event) => {
  const page = Number(getQuery(event).page ?? 1)
  return await listProjects(page)
})
```

`server/middleware/` runs before every request, which suits logging, headers and rate limiting.
`server/plugins/` runs once when the server starts and can hook into Nitro's lifecycle.

## shared/, public/ and the root

`shared/` holds code that runs in both bundles: types for requests and responses, validation rules,
formatting helpers. Files directly in `shared/types/` and `shared/utils/` are auto-imported; anything
else is imported with the `#shared` alias. Code in `shared/` cannot import Vue or Nitro code, since it
must run in both.

```ts
// app/composables/useProjects.ts
import type { Project } from '#shared/types/project'

export const useProjects = () => useFetch<Project[]>('/api/projects', { key: 'projects' })
```

`public/` is served as-is from the site root, so `public/favicon.ico` becomes `/favicon.ico`. Files
in `app/assets/` go through the build instead. The root holds `nuxt.config.ts` (modules, runtime
config, Nitro preset), `package.json`, the lockfile and `.env.example`.

## Auto-imports

Nuxt imports these for you, with full types:

- Vue APIs such as `ref`, `computed` and `watch`, and Nuxt composables such as `useFetch`,
  `useState` and `useRuntimeConfig`.
- Your components, composables and `app/utils/`.
- In `server/`: your `server/utils/` and the h3 helpers such as `defineEventHandler`, `getQuery`,
  `readBody` and `createError`.

Types for auto-imports are generated into `.nuxt/` by the dev server and by `nuxi prepare`, which
the default `postinstall` script runs after `npm install`. If your editor shows auto-imported names
as unknown, run `npx nuxi prepare` and reload the window. Import your own types explicitly: it makes
clear where they come from.

## Runtime config and secrets

Declare every setting in `nuxt.config.ts` with an empty default, then set the real values with
`NUXT_` environment variables. Keys under `runtimeConfig` stay on the server; keys under
`runtimeConfig.public` are sent to the browser.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  runtimeConfig: {
    // Server only. Set with NUXT_SUPABASE_SERVICE_ROLE_KEY
    supabaseServiceRoleKey: '',
    public: {
      // Sent to the browser. Set with NUXT_PUBLIC_SUPABASE_URL
      supabaseUrl: '',
    },
  },
})
```

On the server, read it with `useRuntimeConfig(event)`; in components, `useRuntimeConfig().public` is
all there is. In production, set the values in your host: on Cloudflare Workers, use the dashboard or
`wrangler secret put NUXT_SUPABASE_SERVICE_ROLE_KEY`.

:::warning Public means public
Everything under `runtimeConfig.public` and in `app/app.config.ts` ends up in the JavaScript that
browsers download. Never put a secret there, whatever the variable is called.
:::

Next, read [Data fetching](/nuxt/data-fetching) for `useFetch` and [Security](/best-practices/security)
for what else belongs on the server.
