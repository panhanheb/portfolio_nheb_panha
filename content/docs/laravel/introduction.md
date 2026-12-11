---
title: Introduction
summary: What Laravel is, how to create and run your first app, and how the Laravel pages of these docs fit together.
---

Laravel is a PHP framework for web applications and JSON APIs. These pages use it the way a
Flutter or Nuxt developer usually needs it: as the backend. You install it with PostgreSQL,
model your data with Eloquent and build a versioned, token-authenticated API that a mobile app
can call.

## What is Laravel?

Laravel gives you the parts every backend needs, already wired together: routing, controllers,
validation, an ORM (Eloquent), migrations, queues, scheduled jobs, mail, caching and
authentication. Conventions decide where code goes and what it is called, so a new model,
migration or controller is one Artisan command away and looks the same in every project.

A request enters through `public/index.php`, passes through middleware (authentication, rate
limits, CORS), reaches a route and its controller, and leaves as a response: an HTML view, a
redirect or, for an API, JSON. Laravel 13 (March 2026) is the current major release and needs
PHP 8.3 or newer. Laravel 12 receives security fixes until February 2027 and runs on PHP 8.2 or
newer. Everything on these pages works on both.

## Getting started

:::steps
1. **Install PHP and Composer**
   Install PHP, Composer and the Laravel installer, or Laravel Herd, which bundles all three.
2. **Create a project**
   Run `laravel new my-app` and choose a starter kit, a test framework and a database.
3. **Run the app**
   Start the PHP server, a queue worker and Vite together with `composer run dev`.

```bash
# Install the Laravel installer (PHP and Composer already installed)
composer global require laravel/installer

# Create a new project
laravel new my-app
cd my-app

# Start the app on http://localhost:8000
composer run dev
```
:::

`composer run dev` also starts Vite, so it needs Node.js and the packages from `npm install`
(the installer offers to run it for you). For an API without a frontend, `php artisan serve` is
enough. The full setup, including PostgreSQL and Herd on Windows, is on the
[Installation](/laravel/installation) page.

## Core concepts

:::cards
- :download: [Installation](/laravel/installation) PHP, Composer, Herd, the .env file, PostgreSQL and migrations.
- :database: [Eloquent](/laravel/eloquent) Models, relationships, eager loading, scopes, pagination and transactions.
- :api: [Building APIs](/laravel/api) Versioned routes, Form Requests, API Resources, Sanctum tokens and tests.
:::

## Project structure

A new project has more folders than you need on day one. These are the ones you work in:

```text
my-app/
  app/
    Http/
      Controllers/          # controllers, e.g. Api/V1/ProjectController.php
      Requests/             # Form Request classes: validation and authorization
      Resources/            # API Resources: how a model becomes JSON
    Models/                 # Eloquent models
    Policies/               # who may view, update or delete a model
    Providers/              # AppServiceProvider: rate limiters, strict mode
  bootstrap/app.php         # routing, middleware and exception handling
  config/                   # configuration, values read from .env
  database/
    migrations/             # schema changes, applied with php artisan migrate
    factories/  seeders/    # fake data for tests and local development
  public/index.php          # the only entry point the web server sees
  routes/
    web.php                 # pages and forms (session, CSRF)
    api.php                 # stateless JSON routes under /api
    console.php             # Artisan commands and the scheduler
  storage/                  # logs, cache and uploaded files
  tests/Feature/  tests/Unit/
  .env                      # local settings and secrets, never committed
  artisan                   # the CLI: php artisan list
```

- **There is no `app/Http/Kernel.php`** in current versions. Middleware, routing and exception
  rendering are configured in `bootstrap/app.php`.
- **`routes/api.php` does not exist** until you run `php artisan install:api`, which also
  installs Sanctum for token authentication.
- **Generators keep the layout consistent.** `php artisan make:model`, `make:controller`,
  `make:request` and `make:resource` put each class in the right folder with the right namespace.

## When to use it

Laravel fits well when the backend has real work to do: relational data with rules around it,
background jobs, scheduled tasks, emails, payments or an admin area. It is a good match for a
REST API behind a [Flutter app](/flutter/architecture), it runs on cheap PHP hosting or in a
[Docker](/docker/introduction) container, and its test tooling makes API changes safe.

If your app mostly needs CRUD, auth and file storage with per-row permissions, a hosted backend
like [Supabase](/supabase/introduction) can be less to run. If you only need a few endpoints next
to a website, [Nuxt server routes](/nuxt/server-routes) keep everything in one project. Many
teams combine them: Supabase or Laravel for data, Nuxt for the website.

## Next steps

- [Installation](/laravel/installation): set up PHP, PostgreSQL and your first migrations.
- [Eloquent](/laravel/eloquent): define models and query them without N+1 problems.
- [Building APIs](/laravel/api): ship a versioned JSON API with token auth for mobile clients.
- [PostgreSQL](/postgresql/introduction): the database used throughout these pages.
- [Docker Compose](/docker/compose): run PostgreSQL locally without installing it.
