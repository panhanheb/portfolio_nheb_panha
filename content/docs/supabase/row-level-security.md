---
title: Row Level Security
summary: Protect every Supabase table with RLS policies, from owner-only rows and public reads to admin checks, and test them before you ship.
---

Your Flutter app and your website talk to the database with a public key that anyone can copy. What
stops a user from reading everyone's data is row level security (RLS): policies inside PostgreSQL
that run on every query and decide which rows each user may see and change. Treat RLS as required on
every table the API can reach.

## How RLS works

```sql
alter table public.notes enable row level security;
```

Once RLS is on, nothing is allowed until a policy allows it: selects return no rows and writes fail
with "new row violates row-level security policy". Each policy applies to one or more commands
(`select`, `insert`, `update`, `delete` or `all`) and roles, and when several policies apply they are
combined with OR: a row is visible if any policy allows it.

Policies only choose rows. Before them, PostgreSQL checks grants: whether the `anon` or `authenticated`
role may run that command on the table at all. A missing grant fails with a permission error before
any policy runs. Some projects grant everything on new `public` tables by default and some don't, so
grant what each role needs explicitly:

```sql
grant select on table public.posts to anon;
grant select, insert, update, delete on table public.posts to authenticated;
```

Two kinds of connection skip RLS entirely: the secret (`service_role`) key, and the table owner, such
as the `postgres` user in the SQL editor. That is why a query that works in the SQL editor can return
nothing in the app.

## Policies: using and with check

`using` filters existing rows; `with check` validates the rows being written.

| Command | `using` checks | `with check` checks |
| --- | --- | --- |
| `select` | which rows are visible | not used |
| `insert` | not used | each new row |
| `update` | which rows may be updated | each row after the update (defaults to `using` when left out) |
| `delete` | which rows may be deleted | not used |

An `update` also needs a `select` policy that lets the user see the row, because the update has to
find it first.

## Owner-only rows

The most common pattern: each user sees and edits only their own rows.

```sql
create table public.notes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.notes enable row level security;
grant select, insert, update, delete on table public.notes to authenticated;
create index notes_user_id_idx on public.notes (user_id);

create policy "Owners read notes" on public.notes
for select to authenticated using ((select auth.uid()) = user_id);

create policy "Owners create notes" on public.notes
for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Owners update notes" on public.notes
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Owners delete notes" on public.notes
for delete to authenticated using ((select auth.uid()) = user_id);
```

The app no longer needs to filter by user for safety: `supabase.from('notes').select()` returns only
the caller's notes. The `with check` on update stops a user from moving a note to someone else by
changing `user_id`.

## Public reads and admin access

Content sites usually let everyone read published rows, while authors and admins see more. Separate
policies for the same command add up:

```sql
create policy "Anyone reads published posts" on public.posts
for select to anon, authenticated
using (status = 'published');

create policy "Authors read their own drafts" on public.posts
for select to authenticated
using ((select auth.uid()) = author_id);
```

For admins, keep the list of admins in a table that the API can't reach, and check it with a function:

```sql
create schema if not exists private;

create table private.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.admin_users where user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_admin() from public;   -- PUBLIC means every role here
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

create policy "Admins manage posts" on public.posts
for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
```

`security definer` runs the function with its owner's rights, so it can read `admin_users` even though
users can't. That makes the fixed `search_path` essential: with `''`, every name inside must be
schema-qualified, and a user can't slip in a look-alike table or function from another schema. Keep
such functions out of exposed schemas like `public`, where the Data API would let anyone call them.

The admin dashboard of this site follows the same idea: an `is_admin()` function matches the
signed-in email against an `admin_users` table that has RLS on and no policies. That function lives
in `public`, which is acceptable only because it returns nothing but true or false; a definer function
that returns or changes data belongs in a private schema.

## Testing policies

Test as the users your app has, not as `postgres`. In the SQL editor, impersonate a user inside a
transaction that you roll back:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select auth.uid();                  -- the id above
select count(*) from public.notes;  -- only this user's notes

-- Must fail: new row violates row-level security policy
insert into public.notes (user_id, body)
values ('00000000-0000-0000-0000-000000000002', 'not mine');
rollback;
```

Repeat with `set local role anon;` to see what a signed-out visitor gets. The SQL editor also has a
role selector to run queries as `anon` or as a specific user. For regression tests, write pgTAP tests
in `supabase/tests` and run them with `supabase test db` in CI, and keep one end-to-end check in the
app with two real accounts: user B must not see user A's rows.

## Common mistakes

- **RLS off.** A table created with SQL starts with RLS disabled. The dashboard's Security Advisor
  flags public tables without RLS; check it after every migration.
- **RLS on, no policies.** Everything is denied, which looks like an empty table rather than an error.
- **Policies that leak.** `using (true)` on `update` or `delete`, or `to authenticated` with no row
  condition, means any signed-in user (and anyone can sign up) can change every row.
- **A loose check.** `with check (auth.uid() is not null)` on insert lets a user create rows owned by
  someone else. Tie the new row to the user: `with check ((select auth.uid()) = user_id)`.
- **Trusting user metadata.** `auth.jwt() -> 'user_metadata'` is editable by the user. Use
  `app_metadata` or your own table for roles.
- **Views.** A view runs with its owner's rights and bypasses RLS. Create views
  `with (security_invoker = true)` so the caller's policies apply.
- **Secret key in the client.** It bypasses every policy. See [Auth](/supabase/auth#which-key-goes-where).

## Performance

Policies are extra `where` conditions on every query, so make them cheap:

- **Index the columns policies use**, such as `user_id` and `author_id`.
  See [indexes](/postgresql/indexes).
- **Wrap functions in a select:** `(select auth.uid()) = user_id` is evaluated once per statement,
  while `auth.uid() = user_id` may be called for every row.
- **Name the role** with `to authenticated`, so the policy is skipped entirely for `anon` requests.
- **Avoid joins to the row's table.** Look up the user's allowed ids once instead:

```sql
create policy "Members read team projects" on public.projects
for select to authenticated
using (
  team_id in (select team_id from public.team_members where user_id = (select auth.uid()))
);
```

- **Filter in the query too:** `.eq('user_id', userId)` lets PostgreSQL use the index directly,
  even though the policy already limits the rows.

Measure with `explain analyze` while impersonating a user, as in the test above, to see the policy's
real cost. For keeping these queries in one place in the app, see
[Flutter architecture](/flutter/architecture).
