---
title: Security
summary: Keep secrets on servers, validate every input, enforce access where the data lives and keep dependencies, transport and logs safe.
---

Most security problems in apps like these are not clever attacks. They are a key committed to Git, an
endpoint that trusts the user id the client sends, or a table without Row Level Security. This page
covers the habits that prevent them in Flutter, Nuxt, Laravel and Supabase projects. Treat it as a
checklist for every feature that stores data or talks to a server.

## Keep secrets secret

A secret is any value that grants access: service keys, database passwords, API tokens for payments,
email or AI services, OAuth client secrets, webhook signing secrets.

- **Secrets live in environment variables** on the server: `.env` locally, the hosting platform or
  CI secrets store in production. `.env` is in `.gitignore`; `.env.example` lists names only.
- **Nothing in a client is secret.** A Flutter app, a browser bundle, and everything under
  `runtimeConfig.public` in Nuxt can be read by anyone who has them, obfuscated or not. Apps hold only
  public values; privileged work goes through your server or an Edge Function.
- **One key per environment and per service**, so you can revoke one without breaking the others.
- **Rotate a leaked key immediately**, then fix the cause, then clean up. Turn on secret scanning
  and push protection for your GitHub repositories where they are available.

| Value | Where it may live |
| --- | --- |
| Supabase URL and publishable (anon) key | App, browser, `runtimeConfig.public` |
| Supabase secret key or legacy `service_role` key | Server only: `runtimeConfig`, Edge Functions, Laravel `.env` |
| Database passwords, third-party API keys | Server only |
| Webhook and OAuth client secrets | Server only |

:::danger A committed service-role key is a leaked key
The Supabase `service_role` key, and the newer secret keys that start with `sb_secret_`, bypass Row
Level Security: whoever has one can read and change every row in your project. If one was ever
committed, pushed, pasted in a chat or built into an app, replace it in the Supabase dashboard
(Settings > API Keys) right away and update every server that uses it. Deleting the commit does not
help, because clones, forks and caches keep the old history.
:::

## Validate input on the server

Validation in a form or a Flutter screen is for the user's convenience. The server must check every
field again, because anyone can call your API without your UI. Check types, lengths, formats and
allowed values, and reject everything else with a 4xx error.

```ts
// server/api/projects/index.post.ts
import { z } from 'zod'

const Body = z.object({
  title: z.string().trim().min(1).max(120),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  tags: z.array(z.string().trim().max(30)).max(8).default([]),
})

export default defineEventHandler(async (event) => {
  const parsed = Body.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Check the project fields.' })
  return await createProject(parsed.data)
})
```

```php
// app/Http/Controllers/ProjectController.php
public function store(Request $request)
{
    $data = $request->validate([
        'title' => ['required', 'string', 'max:120'],
        'slug' => ['required', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:projects,slug'],
        'tags' => ['array', 'max:8'],
        'tags.*' => ['string', 'max:30'],
    ]);

    return Project::create($data);
}
```

Use parameterized queries (Eloquent, the query builder, the Supabase client) and never build SQL by
joining strings with user input. Never render user content as HTML with `v-html` unless the server
has sanitized it.

## Authorize where the data lives

Hiding a button is not access control. Decide who may read or change a row in the database or on the
server, from the signed-in user's session, never from an id or a role the client sends.

With Supabase, enable Row Level Security on every table in an exposed schema and write a policy for
each operation. With RLS on and no policy, nobody can reach the table through the API; with a policy
that is too broad, everybody can. See [Row Level Security](/supabase/row-level-security).

```sql
-- Each user can read and add only their own notes
alter table public.notes enable row level security;

create policy "Users read their own notes"
  on public.notes for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own notes"
  on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);
```

On your own server, load the record and check ownership before you act on it. In Laravel, put the
rule in a policy and call `Gate::authorize('update', $project)` in the controller. Admin pages need
a role check on the server for every request, not only a hidden link.

## Keep dependencies up to date

Every package you add is code you trust. Prefer maintained packages with a clear owner, commit the
lockfile (`package-lock.json`, `composer.lock`, and `pubspec.lock` for apps), and check for known
vulnerabilities and outdated packages regularly:

```bash
# Node.js: known vulnerabilities, then outdated packages
npm audit
npm outdated
# PHP: known vulnerabilities, then outdated direct dependencies
composer audit
composer outdated --direct
# Flutter: packages with newer versions
flutter pub outdated
```

Let Dependabot or Renovate open update pull requests, and let CI run the tests on them. Read the
changelog before a major upgrade, and avoid `npm audit fix --force`: it can install breaking
versions without asking.

## Transport, logging and rate limits

- **HTTPS everywhere.** Serve sites only over HTTPS and send a `Strict-Transport-Security` header.
  Android blocks cleartext HTTP by default for apps targeting Android 9 or later, and iOS requires
  HTTPS through App Transport Security: don't add exceptions for production.
- **Safe cookies.** Session cookies are `Secure`, `HttpOnly` and have a `SameSite` value.
- **Safe logs.** Never log passwords, tokens, API keys, full card numbers or personal data such as
  addresses and phone numbers. Log ids instead. Users get a short, generic error message; details go
  to server logs and your error tracker.
- **Rate limits** on sign-in, sign-up, password reset, contact forms and anything that costs money
  per call, such as AI and SMS endpoints. In Laravel, add the `throttle` middleware
  (`throttle:5,1` allows five requests a minute). In Nuxt, use a server middleware or your host's
  rate limiting rules.

## Least privilege

Give every user, key and service only the access it needs, for as short a time as it needs it:

- Apps use the publishable key with Row Level Security; only backend code uses a secret key.
- Application database users are not superusers. Reporting tools get read-only access.
- GitHub tokens are fine-grained, limited to the repositories and permissions they need, and expire.
- CI secrets are scoped to the environments that use them, and production secrets are not available
  to pull requests from forks.
- Containers run as a non-root user. See [Dockerfile](/docker/dockerfile).
- Remove access as soon as it is no longer needed: old keys, former collaborators, unused services.
