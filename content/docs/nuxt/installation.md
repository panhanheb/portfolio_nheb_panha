---
title: Installation
summary: Create a Nuxt 4 project, learn its app/ folder layout, add modules, configure environment variables and build for production.
---

This page sets up a Nuxt 4 project and explains what each generated folder is for. You add
modules with one command, keep configuration in `runtimeConfig` fed by `NUXT_` environment
variables, and use the dev, build and preview commands that every Nuxt project shares.

## Requirements

- **Node.js 22 or newer.** Use the current LTS release; check with `node -v`.
- **A package manager.** npm ships with Node.js; pnpm, Yarn and Bun work the same way.
- **An editor with Vue support.** VS Code with the official Vue extension gives you type checking
  inside `.vue` files; see [VS Code](/setup/vs-code).

## Create a project

```bash
# Create a project in ./my-app
npm create nuxt@latest my-app
cd my-app

# Start the dev server and open the browser
npm run dev -- -o
```

The wizard asks a few questions, such as the package manager, whether to initialize Git and
which official modules to install. The defaults are fine, and you can add modules later. The dev
server runs on `http://localhost:3000` with hot module replacement.

## The Nuxt 4 folder layout

Nuxt 4 separates the Vue app (`app/`) from the server (`server/`) and from code both can use
(`shared/`). Only the folders you create exist; Nuxt picks them up automatically.

```text
my-app/
  app/
    app.vue          # root component: <NuxtLayout> and <NuxtPage> live here
    pages/           # file-based routes
    layouts/         # page shells: default.vue, admin.vue
    components/      # auto-imported components
    composables/     # auto-imported composables (useProjects.ts)
    middleware/      # route middleware: auth checks before navigation
    plugins/         # code that runs when the app starts
    utils/           # auto-imported helpers
    assets/          # CSS and images processed by Vite
    error.vue        # error page
  server/
    api/  routes/  middleware/  plugins/  utils/
  shared/
    types/  utils/   # auto-imported in app/ and server/
  public/            # served unchanged at the site root
  nuxt.config.ts
  .env               # local variables, ignored by Git
  .nuxt/  .output/   # generated: types, dev build and production build
```

In imports, `~` (or `@`) points to `app/`, `~~` (or `@@`) to the project root and `#shared` to
`shared/`. Code in `shared/` must not import Vue or Nitro code, since it runs on both sides.
Never edit `.nuxt/` or `.output/`; both are rebuilt and belong in `.gitignore`. A complete
example tree is on [Project Structure](/project-structure/nuxt-app).

## Add modules

Modules add features at build time: icons, Tailwind CSS, Pinia, image optimization, content.
`nuxt module add` installs the package and registers it in `nuxt.config.ts`:

```bash
# Install and register modules
npx nuxt module add icon
npx nuxt module add pinia
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  modules: ['@nuxt/icon', '@pinia/nuxt'],
  devtools: { enabled: true },
})
```

Prefer a module over wiring a library into a plugin by hand: modules configure auto-imports,
server-side rendering and types for you. Browse them at [nuxt.com/modules](https://nuxt.com/modules).

## Environment variables and runtime config

Declare every setting in `runtimeConfig` with an empty default, then fill it from the
environment. Keys at the top level stay on the server; keys under `public` are sent to the
browser.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  runtimeConfig: {
    supabaseServiceRoleKey: '', // server only
    public: {
      supabaseUrl: '',          // available in the browser too
      siteUrl: '',
    },
  },
})
```

Each key is overridden by an uppercase variable with the `NUXT_` prefix (`NUXT_PUBLIC_` for
public keys), where a change of case becomes an underscore:

```env
# .env (local development only)
NUXT_SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NUXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NUXT_PUBLIC_SITE_URL=http://localhost:3000
```

Read values with `useRuntimeConfig()` in components and `useRuntimeConfig(event)` in server
routes. In the browser, only `config.public` has values.

:::warning Only public values under public
Everything under `runtimeConfig.public` is embedded in the page and readable by anyone. API keys
with write access, service-role keys and webhook secrets belong at the top level and are only
used in [server routes](/nuxt/server-routes).
:::

The Nuxt CLI reads `.env` during `dev`, `build` and `generate`, but the built server does not.
In production, set the same `NUXT_*` variables on the host (for Cloudflare, as Worker variables
and secrets).

## Develop, build and preview

```bash
# Development server with hot module replacement
npm run dev

# Production build into .output/
npm run build

# Serve the production build locally to test it
npm run preview

# Prerender every page into static files in .output/public
npm run generate

# Type-check the app and server code (needs vue-tsc and typescript as dev dependencies)
npx nuxt typecheck
```

With the default Node.js preset, `node .output/server/index.mjs` runs the build on any server
with Node.js. For other targets, set a Nitro preset; the
[Cloudflare Workers](/nuxt/server-routes#deploy-to-cloudflare-workers) setup is on the server
routes page.

:::tip
When the dev server shows stale types or odd caching errors after upgrading packages, run
`npx nuxt cleanup` to delete the generated folders and caches, then start it again.
:::

## Next steps

- [Data fetching](/nuxt/data-fetching): load data in pages with `useFetch` and `useAsyncData`.
- [Server routes](/nuxt/server-routes): add API endpoints under `server/api`.
- [Git workflow](/git/workflow): commit the project without `.env` and build output.
- [Supabase](/supabase/introduction): connect a database and auth.
