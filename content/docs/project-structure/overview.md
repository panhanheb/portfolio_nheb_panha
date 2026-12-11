---
title: Project Structure
summary: The principles behind every project layout here, how Flutter, Nuxt and Laravel compare, naming rules and where config and secrets live.
---

Every project in these docs is laid out with the same few principles, whatever the framework. When
you know them, you can open an unfamiliar codebase and guess where a screen, an API route or a
setting lives before you search for it. This page covers the principles, compares the three main
layouts and sets the naming and configuration rules. The Flutter and Nuxt pages then go folder by
folder.

## Principles

- **Feature-first.** Code is grouped by what it does for the user (`orders`, `auth`, `projects`),
  not by its technical kind. Everything for one feature sits in one folder, so a change usually
  touches one place, and deleting a feature means deleting a folder.
- **Layers with one dependency direction.** Inside a feature, UI depends on domain logic, and data
  access implements what the domain asks for. Dependencies point inward, never back: the domain
  layer doesn't import widgets, pages or database clients.
- **Shared code in one place.** Code used by several features lives in `core/` (Flutter) or
  `shared/` and `server/utils/` (Nuxt). Features never import each other's internals; when two
  features need the same thing, move it to the shared folder.
- **Config at the root.** Build, lint, formatter and environment files sit at the top of the
  repository, where tools look for them and where you notice when they change.
- **Tests mirror sources.** A test lives at the same relative path as the file it tests, so
  `lib/features/orders/data/order_repository_impl.dart` is tested in
  `test/features/orders/data/order_repository_impl_test.dart`.

```text
presentation  ->  domain  <-  data
      \             |           /
       +-------->  core  <-----+
```

## Flutter, Nuxt and Laravel side by side

Laravel keeps its own conventional layout, grouped by kind. Follow it: the framework, its tools and
other Laravel developers expect files where the docs put them.

| Concern | Flutter | Nuxt 4 | Laravel |
| --- | --- | --- | --- |
| Entry point | `lib/main.dart` | `app/app.vue` | `public/index.php`, `bootstrap/app.php` |
| Screens and pages | `lib/features/<feature>/presentation/` | `app/pages/` | `resources/views/` or a Vue/React frontend |
| Feature logic | `lib/features/<feature>/domain/` | `app/composables/`, `server/utils/` | `app/Models/`, `app/Http/Controllers/` |
| Shared code | `lib/core/` | `shared/`, `app/utils/` | Folders you add under `app/`, such as `app/Services/` |
| API endpoints | None: calls Supabase or a REST API | `server/api/` | `routes/api.php` |
| Database schema | Supabase migrations | Supabase migrations | `database/migrations/` |
| Framework config | `pubspec.yaml`, `analysis_options.yaml` | `nuxt.config.ts` | `config/*.php` |
| Environment values | `env/*.json` via `--dart-define-from-file` | `.env` read into `runtimeConfig` | `.env` read in `config/*.php` |
| Tests | `test/` mirrors `lib/` | `tests/` | `tests/Feature/`, `tests/Unit/` |

:::note
New Laravel apps don't include `routes/api.php`. Run `php artisan install:api` to add it, along with
token authentication through Sanctum. See [Laravel API](/laravel/api).
:::

## Naming conventions

Follow the style of each language, even in a repository that mixes several:

| Language | Files | Types and classes | Functions and variables |
| --- | --- | --- | --- |
| Dart | `snake_case.dart` | `UpperCamelCase` | `lowerCamelCase` |
| TypeScript | `camelCase.ts`, composables `useProjects.ts` | `PascalCase` | `camelCase` |
| Vue | `PascalCase.vue` components, `kebab-case.vue` pages | `PascalCase` | `camelCase` |
| PHP | `PascalCase.php`, one class per file | `PascalCase` | `camelCase` methods and properties |
| SQL | `<timestamp>_<description>.sql` migrations | `snake_case` tables, plural | `snake_case` columns |

A few rules apply everywhere:

- **Names say what, not how.** `OrderRepository`, not `OrderHelper`; `canRequestRefund()`, not
  `check()`.
- **URLs and route files use kebab-case**: `app/pages/case-studies/[slug].vue` serves
  `/case-studies/:slug`.
- **Booleans read as questions**: `isLoading`, `hasMore`, `canEdit`.
- **One name per concept.** If the database says `orders`, the code doesn't say `bookings`.

## Config, environment and secrets

| What | Where it lives | Committed? |
| --- | --- | --- |
| Tool and framework config | Root files such as `pubspec.yaml`, `nuxt.config.ts`, `composer.json`, `.editorconfig` | Yes |
| The list of variables a project reads | `.env.example`, with placeholders | Yes |
| Local values, including your secrets | `.env` | No, it is in `.gitignore` |
| Production secrets | The hosting platform or CI secrets store | Never in the repository |

Each framework draws the line between public and secret values in its own way:

- **Flutter**: everything passed with `--dart-define-from-file` is compiled into the app, so those
  files hold only public values such as the API URL and the Supabase publishable key.
- **Nuxt**: `runtimeConfig` is server-only; anything under `runtimeConfig.public` is sent to the
  browser. Both are set with `NUXT_` environment variables.
- **Laravel**: read `.env` with `env()` only inside `config/*.php`, and use `config()` everywhere
  else. Once the config is cached in production, `env()` calls outside config files return `null`.

## Pages in this topic

:::cards
- :phone_android: [Flutter app](/project-structure/flutter-app) The `lib/` tree: core, features and their data, domain and presentation layers.
- :web: [Nuxt app](/project-structure/nuxt-app) The `app/`, `server/` and `shared/` folders, auto-imports and runtime config.
- :account_tree: [Flutter architecture](/flutter/architecture) Layer rules, the Result type and error mapping in depth.
- :dns: [Laravel introduction](/laravel/introduction) Routing, Eloquent and the conventional Laravel layout.
:::

## Next steps

- Walk through a full Flutter layout in [Flutter app](/project-structure/flutter-app).
- See how a Nuxt 4 project splits browser and server code in [Nuxt app](/project-structure/nuxt-app).
- Keep the structure healthy with [Best Practices](/best-practices/overview).
