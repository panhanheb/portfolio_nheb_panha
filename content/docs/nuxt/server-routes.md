---
title: Server routes
summary: Build API endpoints in Nuxt with Nitro, validate input, keep secrets on the server, call Supabase and deploy to Cloudflare Workers.
---

Every Nuxt app has a backend: the `server/` folder, run by Nitro. Files in `server/api/` become
HTTP endpoints, helpers in `server/utils/` are shared between them, and secrets from
`runtimeConfig` never leave the server. This page builds typed, validated endpoints, connects
them to Supabase and deploys the whole app to Cloudflare Workers.

## File-based API routes

The file path is the URL, and an optional suffix restricts the HTTP method:

| File | Route |
| --- | --- |
| `server/api/projects/index.get.ts` | `GET /api/projects` |
| `server/api/projects/index.post.ts` | `POST /api/projects` |
| `server/api/projects/[slug].get.ts` | `GET /api/projects/:slug` |
| `server/api/projects/[slug].delete.ts` | `DELETE /api/projects/:slug` |
| `server/routes/sitemap.xml.ts` | `/sitemap.xml` (no `/api` prefix) |

Each file exports a handler built with `defineEventHandler`. Return an object or an array and
Nuxt sends JSON; `useFetch` and `$fetch` in your pages get its type automatically.

```ts
// server/api/projects/[slug].get.ts
export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    throw createError({ status: 400, statusText: 'Invalid slug.' })
  }

  const project = await findProject(event, slug) // from server/utils, auto-imported
  if (!project) throw createError({ status: 404, statusText: 'Project not found.' })
  return project
})
```

`getQuery(event)` returns the query string as an object, and `readBody(event)` the parsed JSON
body. Both are unchecked user input until you validate them.

## Validate input

Validate every value that comes from the client before you use it. With a schema library such
as Zod (`npm install zod`), the validated helpers reject bad input with a `400` for you:

```ts
// server/api/projects/index.post.ts
import { z } from 'zod'

const Body = z.object({
  title: z.string().trim().min(1).max(120),
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
})

export default defineEventHandler(async (event) => {
  await requireAdmin(event) // your own check in server/utils, throws 401/403
  const input = await readValidatedBody(event, Body.parse)
  const project = await createProject(event, input)
  setResponseStatus(event, 201)
  return project
})
```

`getValidatedQuery(event, Schema.parse)` and `getValidatedRouterParams(event, Schema.parse)` do
the same for the query string and path parameters; `z.coerce.number()` turns `?page=2` into a
number. Without a library, write a small reader that checks types, lengths and patterns.

### Errors

Throw `createError` with a status and a short text that is safe for users to see. Current Nuxt
docs use `status` and `statusText`; the older `statusCode` and `statusMessage` names still work.
Log details with `console.error` on the server and never put stack traces, SQL or secrets in the
response. Structured details for the client go in `data`.

## Middleware and server utils

Files in `server/middleware/` run before every server request, pages included. They add context
or reject a request; they must not return a response:

```ts
// server/middleware/api-auth.ts
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/admin/')) return
  event.context.user = await requireAdmin(event) // throws 401/403 on failure
})
```

Everything exported from `server/utils/` is auto-imported in all server files, which is where
`findProject`, `createProject` and `requireAdmin` above live. Keep handlers short: validate,
call a util, return the result.

## Secrets and Supabase on the server

Server code reads private config with `useRuntimeConfig(event)`. This helper creates a Supabase
client with the service-role key, which exists only on the server:

```ts
// server/utils/supabase.ts
import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'

export function serverSupabase(event: H3Event) {
  const config = useRuntimeConfig(event)
  return createClient(config.public.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
```

```ts
// server/api/projects/index.get.ts
export default defineEventHandler(async (event) => {
  const { data, error } = await serverSupabase(event)
    .from('projects')
    .select('slug, title, summary')
    .eq('published', true)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('projects query failed:', error.message)
    throw createError({ status: 502, statusText: 'Could not load projects.' })
  }
  setHeader(event, 'cache-control', 'public, max-age=60')
  return { items: data }
})
```

:::warning The service-role key bypasses Row Level Security
Use it only in server routes that validate input and check permissions themselves. To act on
behalf of a signed-in user, use the anon key with the user's session so that
[Row Level Security](/supabase/row-level-security) applies. See also
[Security](/best-practices/security).
:::

## Deploy to Cloudflare Workers

Nitro builds for Cloudflare Workers with the `cloudflare_module` preset. Static files are served
through Workers Static Assets:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  nitro: { preset: 'cloudflare_module' },
})
```

```jsonc
// wrangler.jsonc
{
  "name": "my-app",
  "main": "./.output/server/index.mjs",
  "compatibility_date": "2025-09-01",
  "compatibility_flags": ["nodejs_compat"],
  "assets": { "directory": "./.output/public", "binding": "ASSETS" }
}
```

```bash
# Build, then deploy the Worker and its assets
npm run build
npx wrangler deploy

# Store a secret (prompts for the value); public values can be plain variables
npx wrangler secret put NUXT_SUPABASE_SERVICE_ROLE_KEY
```

`.env` is not read in production, so every `NUXT_*` value must be set on the Worker. The Workers
runtime is not Node.js: prefer Web APIs (`fetch`, `crypto.subtle`, streams), rely on
`nodejs_compat` for the Node APIs it supports, and do not expect a writable filesystem.
Cloudflare bindings (KV, R2, D1) are available at `event.context.cloudflare.env`.

## Next steps

- [Data fetching](/nuxt/data-fetching): call these routes from pages with `useFetch`.
- [Supabase auth](/supabase/auth): sign users in and pass their session to the server.
- [GitHub Actions](/git/github-actions): build and deploy on every push to main.
- [Security](/best-practices/security): a checklist for endpoints that handle user data.
