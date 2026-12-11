---
title: Auth
summary: Sign users in with email, one-time codes or OAuth, keep sessions fresh, read the current user in Flutter and Nuxt, and use auth.uid() in policies.
---

Supabase Auth stores users in the `auth.users` table and gives each signed-in client a short-lived
token. The client libraries attach that token to every request, so the database knows who is asking
and your row level security policies can use it. This page shows the same flows in Flutter
(`supabase_flutter`) and TypeScript (`@supabase/supabase-js`).

## How it works

1. The user signs in. Auth returns a session: an access token (a JWT, valid for one hour by default)
   and a refresh token.
2. The client stores the session and sends the access token with every Data API, Storage and Realtime
   request.
3. PostgreSQL runs the request as the `authenticated` role, and `auth.uid()` returns the user's id.
   Requests without a user token run as `anon`.
4. Before the access token expires, the client exchanges the refresh token for a new session.

A refresh token can be used only once, and the clients handle all of this for you. Your job is to
choose sign-in methods, react to sign-in and sign-out, and write policies.

## Which key goes where

| Key | Role | Where it may live |
| --- | --- | --- |
| Publishable (`sb_publishable_...`) or legacy `anon` | `anon`, or `authenticated` with a user token | Flutter apps, browsers, anything public |
| Secret (`sb_secret_...`) or legacy `service_role` | `service_role`, bypasses RLS | Server routes, Edge Functions, CI secrets |

:::danger Never ship the secret or service-role key
Anything inside a Flutter build or a browser bundle can be extracted, and this key skips every
policy: whoever has it can read and change all data. Use it only in server code such as
[Nuxt server routes](/nuxt/server-routes), load it from environment variables, and rotate it at once if
it leaks. See [security best practices](/best-practices/security).
:::

## Signing in

### Email and password

```dart
final supabase = Supabase.instance.client;

// Sign up: sends a confirmation email when "Confirm email" is on
await supabase.auth.signUp(email: email, password: password, data: {'display_name': name});

try {
  final res = await supabase.auth.signInWithPassword(email: email, password: password);
  print('Signed in as ${res.user?.email}');
} on AuthException catch (e) {
  showError(e.message);   // wrong password, unconfirmed email, ...
}
```

```ts
const { error: signUpError } = await supabase.auth.signUp({
  email,
  password,
  options: { data: { display_name: name } },
})

const { data, error } = await supabase.auth.signInWithPassword({ email, password })
if (error) showError(error.message)
```

The Dart client throws an `AuthException`; the JS client returns `{ data, error }` instead of throwing.

### Email OTP and magic links

`signInWithOtp` emails the user. The email template decides what they get: a magic link
(`{{ .ConfirmationURL }}`) or a six-digit code (`{{ .Token }}`). Codes work better in mobile apps
because they need no deep link.

```dart
await supabase.auth.signInWithOtp(email: email, shouldCreateUser: false);
// The user types the code from the email
await supabase.auth.verifyOTP(email: email, token: code, type: OtpType.email);
```

```ts
await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
```

`shouldCreateUser: false` stops the form from creating accounts for unknown addresses.

### OAuth providers

Enable a provider (Google, GitHub, Apple, ...) under **Authentication > Sign In / Providers** with the
client id and secret from that provider. Add every URL the user may return to under
**Authentication > URL Configuration**, including your app's deep link.

```dart
await supabase.auth.signInWithOAuth(
  OAuthProvider.github,
  redirectTo: kIsWeb ? null : 'com.example.myapp://login-callback',
);
```

```ts
await supabase.auth.signInWithOAuth({
  provider: 'github',
  options: { redirectTo: `${window.location.origin}/auth/callback` },
})
```

On Android and iOS, Google and Apple sign-in feel better with the native SDKs: get an ID token from
the platform and pass it to `signInWithIdToken`, with no browser round-trip.

## The current user and auth state changes

In **Flutter**, the session is stored on the device and restored by `Supabase.initialize`:

```dart
final user = supabase.auth.currentUser;   // null when signed out

final subscription = supabase.auth.onAuthStateChange.listen((data) {
  switch (data.event) {
    case AuthChangeEvent.signedIn:
      // load the profile, go to the home screen
      break;
    case AuthChangeEvent.signedOut:
      // clear cached data, go to the sign-in screen
      break;
    default:
      break;
  }
});
// Cancel it in dispose(): subscription.cancel();
```

Feed the auth stream to your router so protected screens redirect when the user signs out; see
[navigation](/flutter/navigation).

In **TypeScript**:

```ts
const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
  // INITIAL_SESSION, SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED, PASSWORD_RECOVERY
  if (event === 'SIGNED_OUT') navigateTo('/login')
})

// Verify the token before trusting it, e.g. on a server
const { data } = await supabase.auth.getClaims()
const userId = data?.claims.sub

// When the component or page goes away
subscription.unsubscribe()
```

Keep the callback quick and synchronous: awaiting another Supabase call inside it can deadlock the
client. `getSession()` reads the stored session without checking it, which is fine for showing a name
in the UI but not for deciding access on a server. There, use `getClaims()` (verifies the JWT) or
`getUser()` (asks the Auth server). In Nuxt with server-side rendering, the session must live in
cookies; the `@nuxtjs/supabase` module or `@supabase/ssr` sets that up. Sign out with
`supabase.auth.signOut()`.

## Using the user in the database

`auth.uid()` returns the id of the user making the request, and `auth.jwt()` returns all claims of
their token. Policies use them to tie rows to users:

```sql
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select, update on table public.profiles to authenticated;

create policy "Users read their own profile" on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

create policy "Users update their own profile" on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);
```

Create the profile row automatically when a user signs up, with a trigger on `auth.users`:

```sql
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

If this trigger fails, sign-up fails too, so keep it simple. Never base permissions on
`user_metadata` (the `data` passed to `signUp`): users can change it themselves with `updateUser`.
Put roles in `app_metadata`, which only the server can set, or in your own table. The
[row level security](/supabase/row-level-security) page builds on this.
