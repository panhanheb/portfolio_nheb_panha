---
title: Introduction
summary: What Nuxt is, how to create and run your first app, and how the Nuxt pages of these docs fit together.
---

Nuxt is a full-stack framework built on Vue 3. You write pages and components in Vue, and API
endpoints in the same project with its server engine, Nitro. These pages cover a Nuxt 4 app from
the first command to production: the project layout, fetching data without double requests,
server routes that keep secrets safe, and deploying to Cloudflare Workers.

## What is Nuxt?

Plain Vue gives you components; Nuxt adds the application around them. Files in `app/pages/`
become routes, components and composables are auto-imported, and pages can render on the server
so the first response already contains the HTML. That helps search engines, link previews and
slow phones. You choose the rendering per app or per route: server-side rendering (the default),
prerendered static pages, or a client-only single-page app with `ssr: false`.

The `server/` folder is a backend in the same repository. A file such as
`server/api/projects.get.ts` becomes `GET /api/projects`, runs only on the server, and its
return type flows into `useFetch` in your pages. Nitro builds the server for many targets
through presets: Node.js, serverless platforms and edge runtimes such as Cloudflare Workers.

## Getting started

:::steps
1. **Install Node.js**
   Install Node.js 22 or newer, preferably the current LTS release, which includes npm.
2. **Create a project**
   Run `npm create nuxt@latest my-app` and answer the prompts.
3. **Start the dev server**
   Run `npm run dev` and open `http://localhost:3000`. Changes reload instantly.

```bash
# Create a new project
npm create nuxt@latest my-app
cd my-app

# Start the dev server on http://localhost:3000
npm run dev
```
:::

The [Installation](/nuxt/installation) page explains the generated files, modules and
environment variables.

## Core concepts

:::cards
- :download: [Installation](/nuxt/installation) Node.js, the Nuxt 4 folder layout, modules and runtime config.
- :sync: [Data fetching](/nuxt/data-fetching) useFetch, useAsyncData and $fetch without double requests.
- :dns: [Server routes](/nuxt/server-routes) API endpoints with Nitro, validation, secrets and Cloudflare deploys.
:::

## Project structure

Nuxt 4 keeps application code in `app/` and everything else at the root:

```text
my-app/
  app/
    app.vue                 # root component
    pages/                  # routes: pages/projects/[slug].vue -> /projects/:slug
    components/             # auto-imported Vue components
    composables/            # auto-imported composables, e.g. useProjects.ts
    layouts/  middleware/  plugins/  assets/
  server/
    api/                    # API routes under /api, e.g. projects.get.ts
    middleware/             # runs before every server request
    utils/                  # auto-imported server helpers
  shared/                   # types and helpers used by app/ and server/
  public/                   # files served as-is: favicon, robots.txt
  nuxt.config.ts            # modules, rendering, runtime config, Nitro preset
  .env                      # local environment variables, never committed
```

A page is a Vue single-file component. This one fetches from a server route of the same app:

```vue
<!-- app/pages/projects/index.vue -->
<script setup lang="ts">
const { data } = await useFetch('/api/projects')
</script>

<template>
  <ul>
    <li v-for="project in data?.items" :key="project.slug">
      <NuxtLink :to="`/projects/${project.slug}`">{{ project.title }}</NuxtLink>
    </li>
  </ul>
</template>
```

See [Project Structure](/project-structure/nuxt-app) for a complete, larger app tree.

## When to use it

Nuxt is a good choice for websites that must be fast and indexable (portfolios, blogs, docs,
marketing pages), dashboards and admin areas (often as client-rendered routes), and full-stack
apps whose backend is a handful of endpoints next to a database such as
[Supabase](/supabase/introduction). This site is a Nuxt 4 app deployed to Cloudflare Workers.

When the backend grows its own domain logic, queues and many clients (a mobile app, partners),
keep Nuxt as the frontend and move the API to a dedicated backend such as
[Laravel](/laravel/introduction).

## Next steps

- [Installation](/nuxt/installation): create a project and learn its folders and config.
- [Data fetching](/nuxt/data-fetching): load data for pages the Nuxt way.
- [Server routes](/nuxt/server-routes): build the API side of your app.
- [Supabase](/supabase/introduction): add a database, auth and storage.
