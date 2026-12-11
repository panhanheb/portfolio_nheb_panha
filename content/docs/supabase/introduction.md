---
title: Introduction
summary: What Supabase gives you on top of PostgreSQL, how to create a project and query it from Flutter, Nuxt or curl, and how it fits in your apps.
---

Supabase is a backend you don't have to write: a PostgreSQL database with user accounts, an
automatic API, file storage and realtime updates around it. You use it from Flutter and Nuxt through
official client libraries, and you secure it with SQL policies in the database itself.

## What is Supabase?

Every Supabase project is a full PostgreSQL database plus a set of services that read the same data:

- **Auth**: sign-up and sign-in with email, one-time codes, phone and OAuth providers. Users live in
  the `auth.users` table.
- **Data API**: a REST API generated from your tables, so `supabase.from('projects').select()` works
  without writing endpoints.
- **Storage** for files, **Realtime** for listening to changes, and **Edge Functions** for server-side
  TypeScript.

Because the API is open to anyone holding your project's public key, the security model is row level
security (RLS): policies in the database that decide, per user and per row, what can be read and
changed. Supabase is open source and can be self-hosted, and because it is plain PostgreSQL you can
always connect with `psql` or move away with a standard dump.

## Getting started

:::steps
1. **Create a project**
   Sign in at [supabase.com/dashboard](https://supabase.com/dashboard), create a project, save the database password, and pick the region closest to your users (Singapore for Cambodia).
2. **Copy the URL and the public key**
   The **Connect** dialog and **Project Settings > API Keys** show the project URL and the publishable key (`sb_publishable_...`); older projects also have the legacy `anon` key. Both are safe to ship in an app.
3. **Query from a client**
   Install the client for your app, or try the REST API with curl. Create a table first in the SQL editor (below) with a grant and a select policy, or the query fails or returns no rows.

```bash
# JavaScript client (Nuxt, Node, browser)
npm install @supabase/supabase-js

# Flutter client
flutter pub add supabase_flutter

# The REST API directly: RLS decides which rows come back
curl "https://YOUR_PROJECT_REF.supabase.co/rest/v1/projects?select=id,title" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY"
```
:::

A table to try it with, in the SQL editor:

```sql
create table public.projects (
  id bigint generated always as identity primary key,
  title text not null,
  created_at timestamptz not null default now()
);
alter table public.projects enable row level security;

-- The grant lets the API roles run select at all; the policy picks the rows
grant select on table public.projects to anon, authenticated;

create policy "Anyone can read projects" on public.projects
for select to anon, authenticated using (true);

insert into public.projects (title) values ('Panha Docs');
```

The same query from TypeScript and from Flutter:

```ts
import { createClient } from '@supabase/supabase-js'

const supabase = createClient('https://YOUR_PROJECT_REF.supabase.co', 'sb_publishable_...')

const { data, error } = await supabase
  .from('projects')
  .select('id, title')
  .order('created_at', { ascending: false })
  .limit(10)
```

```dart
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(
    url: const String.fromEnvironment('SUPABASE_URL'),
    publishableKey: const String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY'),
  );
  runApp(const MyApp());
}

Future<List<Map<String, dynamic>>> loadProjects() async {
  return await Supabase.instance.client
      .from('projects')
      .select('id, title')
      .order('created_at', ascending: false)
      .limit(10);
}
```

Run the app with `flutter run --dart-define=SUPABASE_URL=... --dart-define=SUPABASE_PUBLISHABLE_KEY=...`
so the values stay out of Git. Older `supabase_flutter` versions call the second parameter `anonKey`.

## Core concepts

:::cards
- :key: [Auth](/supabase/auth) Email, OTP and OAuth sign-in, sessions, the current user and which key goes where.
- :shield: [Row Level Security](/supabase/row-level-security) Policies that decide who reads and writes each row, and how to test them.
:::

Three rules hold the rest together:

- **The public key identifies your project, not a user.** Anyone can copy it from your app. On its
  own it gets the `anon` role; after sign-in, requests carry the user's token and the `authenticated`
  role.
- **Grants and RLS are the security boundary.** Grants decide which operations the `anon` and
  `authenticated` roles may run on a table; policies decide which rows. Many projects grant every
  operation on new `public` tables by default, so a table there without RLS can be read and changed
  by anyone with the public key.
- **The secret key bypasses RLS.** The secret key (`sb_secret_...`, or the legacy `service_role` key)
  belongs only on servers you control.

## How it fits with Flutter and Nuxt

In a **Flutter** app, the client talks to Supabase directly with the publishable key and the user's
session. Keep those calls in repository classes rather than widgets, so screens don't depend on
Supabase and tests can replace it; see [Flutter architecture](/flutter/architecture).

In a **Nuxt** app, the browser can use the same client for public reads and the signed-in user's
data. Anything privileged (admin actions, sending email, calling paid APIs) goes in
[server routes](/nuxt/server-routes), where the secret key sits in private runtime config that never
reaches the browser.

For schema changes, use the Supabase CLI and keep migrations in Git instead of clicking in the
dashboard:

```bash
# Local Supabase in Docker, a new migration, then apply it to your hosted project
npx supabase init
npx supabase start
npx supabase migration new create_projects
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

## Next steps

- [Auth](/supabase/auth): sign users in and get the current user in Flutter and Nuxt.
- [Row Level Security](/supabase/row-level-security): write and test the policies that protect your data.
- [PostgreSQL indexes](/postgresql/indexes) and [schema design](/sql/schema-design): it is all Postgres underneath.
- [Security best practices](/best-practices/security): keys, secrets and what never ships in an app.
