---
title: Data fetching
summary: Load data in Nuxt pages with useFetch, useAsyncData and $fetch, with keys, lazy loading, refreshes and no double requests.
---

Nuxt gives you three ways to request data. `useFetch` and `useAsyncData` load what a page needs
to render and hand the server's result to the browser, so nothing is fetched twice. `$fetch`
sends one-off requests from event handlers, such as form submissions. This page shows when to
use each and how to handle loading, errors, caching and client-only data.

## Choose the right tool

| Tool | Use it for | Runs |
| --- | --- | --- |
| `useFetch(url, options)` | Data a page or component needs to render, from a URL | Server, then reused in the browser |
| `useAsyncData(key, handler)` | Same, when the data comes from several calls or an SDK | Server, then reused in the browser |
| `$fetch(url, options)` | Actions: submit, delete, refresh after a click | Wherever you call it |

`useFetch(url)` is shorthand for `useAsyncData(key, () => $fetch(url))` with a key generated from
the URL and options. Call both at the top level of `<script setup>`, a plugin or route
middleware, not inside functions that run later.

## useFetch

```vue
<!-- app/pages/projects/index.vue -->
<script setup lang="ts">
const route = useRoute()
const page = computed(() => Number(route.query.page) || 1)

// Refetches automatically when `page` changes
const { data, status, error, refresh } = await useFetch('/api/projects', {
  query: { page },
})
</script>

<template>
  <p v-if="status === 'pending'">Loading projects...</p>
  <div v-else-if="error">
    <p>Could not load the projects.</p>
    <button type="button" @click="refresh()">Try again</button>
  </div>
  <p v-else-if="!data?.items.length">No projects yet.</p>
  <ul v-else>
    <li v-for="project in data.items" :key="project.slug">{{ project.title }}</li>
  </ul>
</template>
```

- **`data`** starts as `undefined` and holds the parsed JSON. For Nuxt server routes, its type
  comes from the route's return value, with no manual typing.
- **`status`** is `'idle'`, `'pending'`, `'success'` or `'error'`; `error` holds the failure.
  Always render the loading, error and empty states.
- **Reactive options** (`query`, `body`, a computed or getter URL) trigger a new request when
  they change. Pass `watch: false` to opt out.

### Send less to the browser

Server-fetched data is serialized into the page so the browser can reuse it. Trim it with
`transform` or `pick`; only the result is stored:

```ts
const { data: titles } = await useFetch('/api/projects', {
  transform: (res) => res.items.map(({ slug, title }) => ({ slug, title })),
})
const { data: site } = await useFetch('/api/site', { pick: ['title', 'description'] })
```

## useAsyncData and keys

Use `useAsyncData` when one result is built from several requests or from a client library:

```ts
const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { data } = await useAsyncData(
  () => `project-${slug.value}`, // reactive key: refetches when the slug changes
  async () => {
    const [project, related] = await Promise.all([
      $fetch(`/api/projects/${slug.value}`),
      $fetch('/api/projects', { query: { related: slug.value } }),
    ])
    return { project, related: related.items }
  },
)
```

The key identifies the cached result. Calls with the same key share one `data`, `error` and
`status`, so two components on a page trigger one request; they must also use the same handler,
`transform`, `pick` and `default`. Give `useFetch` an explicit `key` when you want to share or
invalidate its data elsewhere: `useNuxtData(key)` reads the cached value, `refreshNuxtData(key)`
fetches it again and `clearNuxtData(key)` removes it.

The handler must return a truthy value, never `undefined` or `null` (return `[]` or `{}` for
"nothing"), and must not have side effects, because it can run on the server and in the browser.

## Lazy, client-only and refreshing

By default, an awaited call blocks navigation until the data arrives. Change that per call:

```ts
// Render the page now and show a skeleton until the comments arrive
const { data: comments, status } = useLazyFetch('/api/comments', { query: { post: postId } })

// Browser only: per-user data, browser APIs, or anything not needed for SEO
const { data: prefs } = useFetch('/api/me/preferences', { server: false, lazy: true })

// Wait for a click before the first request
const { data: report, execute } = useFetch('/api/report', { immediate: false })
```

`useLazyFetch` is `useFetch` with `lazy: true`; `useLazyAsyncData` works the same way. With
`server: false`, the first request starts only after hydration, so `status` is `'pending'` at
first. Call `refresh()` (or its alias `execute()`) to fetch again, for example after saving.

## Avoid double fetching

```ts
// Wrong: runs on the server, then again in the browser during hydration
const projects = await $fetch('/api/projects')

// Wrong with SSR: the server renders an empty list, then the page jumps
onMounted(async () => { projects.value = await $fetch('/api/projects') })

// Right: fetched once on the server, reused from the payload in the browser
const { data: projects } = await useFetch('/api/projects')
```

Use `$fetch` inside event handlers, then refresh what the page shows:

```ts
async function save(input: ProjectInput) {
  await $fetch('/api/projects', { method: 'POST', body: input })
  await refresh() // from the useFetch call that loads the list
}
```

During server rendering, `useFetch` with a relative URL forwards the visitor's cookies and
headers to your server routes. Plain `$fetch` inside `useAsyncData` does not; call
`const requestFetch = useRequestFetch()` once in setup and use `requestFetch(url)` instead so
session-based routes see the user.

## SSR and single-page apps

With `ssr: false` in `nuxt.config.ts`, as on this site, there is no server render and no
payload: every `useFetch` runs in the browser on first load. The composables are still the right
tool for keys, deduplication, reactivity and typed responses, but you must render the pending
state, and content is missing from the initial HTML that crawlers and link previews see.

You can mix both. Keep SSR on and turn it off only where it does not matter, such as an admin
area:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  routeRules: {
    '/admin/**': { ssr: false },
  },
})
```

## Next steps

- [Server routes](/nuxt/server-routes): build the `/api` endpoints these examples call.
- [Supabase](/supabase/introduction): query a database from server routes or the client.
- [Installation](/nuxt/installation): runtime config for API URLs and keys.
