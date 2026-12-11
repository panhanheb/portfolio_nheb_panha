---
title: Installation
summary: Install PHP, Composer and Laravel on Windows, macOS or Linux, connect PostgreSQL and run your first migrations.
---

This page takes you from a clean machine to a Laravel app running locally against PostgreSQL.
You install PHP and Composer (directly or through Laravel Herd), create or clone a project,
configure the `.env` file, run the migrations and start the development server.

## Requirements

- **PHP 8.3 or newer** for Laravel 13, the current release (Laravel 12 runs on PHP 8.2 or newer).
- **PHP extensions** required by the framework: Ctype, cURL, DOM, Fileinfo, Filter, Hash,
  Mbstring, OpenSSL, PCRE, PDO, Session, Tokenizer and XML. For PostgreSQL you also need
  `pdo_pgsql`.
- **Composer**, the PHP package manager.
- **Node.js and npm** (or Bun) to build frontend assets with Vite. The default skeleton includes
  Vite even if you only build an API.
- **A database.** New projects use SQLite out of the box; these docs use PostgreSQL.

```bash
# Check the PHP version, the loaded extensions and Composer
php -v
php -m
composer --version
```

If `pdo_pgsql` is missing from `php -m`, enable it in your `php.ini` (`extension=pdo_pgsql`) or
install your distribution's PHP PostgreSQL package.

## Install PHP and Composer

### Laravel Herd (Windows and macOS)

[Laravel Herd](https://herd.laravel.com) is the quickest route on Windows and macOS. It installs
PHP, Composer, the `laravel` installer, Node.js and npm, and serves every project in its parked
folder (`~/Herd` on macOS, `%USERPROFILE%\Herd` on Windows) at `http://<folder-name>.test`.
Herd Pro adds managed PostgreSQL, MySQL and Redis services; with the free version, run PostgreSQL
yourself or in [Docker Compose](/docker/compose).

```powershell
# After installing Herd, from PowerShell
cd ~\Herd
laravel new my-app
cd my-app
herd open
```

### php.new or an existing PHP

The Laravel docs link one-line installers from [php.new](https://php.new) that set up PHP,
Composer and the installer in one go (the Windows PowerShell variant is on the
[Laravel installation page](https://laravel.com/docs/installation)). Restart the terminal
afterwards.

```bash
# macOS
/bin/bash -c "$(curl -fsSL https://php.new/install/mac/8.4)"

# Linux
/bin/bash -c "$(curl -fsSL https://php.new/install/linux/8.4)"

# Already have PHP and Composer? Add only the Laravel installer
composer global require laravel/installer
```

If `laravel` is not found after a global install, add Composer's global bin folder to your PATH.
`composer global config bin-dir --absolute` prints where it is.

## Create or clone a project

```bash
# With the installer: prompts for a starter kit, Pest or PHPUnit, and a database
laravel new my-app

# Or with Composer only
composer create-project laravel/laravel my-app
```

For an API-only backend, choose no starter kit. Both commands create `.env` from `.env.example`
and generate the application key for you. When you clone an existing project instead, you do
those steps yourself:

```bash
git clone https://github.com/you/my-app.git
cd my-app
composer install
cp .env.example .env
php artisan key:generate
npm install
```

`php artisan key:generate` writes `APP_KEY`, which Laravel uses to encrypt cookies, sessions and
encrypted casts. Keep it secret, give every environment its own key, and do not change it in
production: everything encrypted with the old key becomes unreadable.

## Configure .env and PostgreSQL

All environment-specific settings live in `.env`. Point the `DB_*` values at PostgreSQL:

```env
APP_NAME="My App"
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost:8000

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=my_app
DB_USERNAME=postgres
DB_PASSWORD=secret
```

Create the database, then apply the migrations in `database/migrations`:

```bash
# Create the database with the PostgreSQL client tools
createdb -U postgres my_app

# Create the tables
php artisan migrate

# See which migrations have run
php artisan migrate:status

# Local only: drop every table, migrate again and run the seeders
php artisan migrate:fresh --seed
```

Install PostgreSQL natively from [PostgreSQL installation](/postgresql/installation), or run it
in a container with [Docker Compose](/docker/compose) and keep `DB_HOST=127.0.0.1`.

:::warning Keep .env out of Git
`.env` holds passwords and `APP_KEY`; only `.env.example` (without real values) is committed. In
production set `APP_ENV=production` and `APP_DEBUG=false`, or error pages will show your
configuration to anyone. See [Security](/best-practices/security).
:::

Read settings with `config('app.name')` in your code, never `env()`. After
`php artisan config:cache` (part of `php artisan optimize` on deploy), `.env` is no longer loaded
and `env()` calls outside the `config/` files return `null`.

## Run the development server

```bash
# PHP server, queue worker and Vite together
composer run dev

# Only the PHP server, enough for an API
php artisan serve

# Reachable from a phone or emulator on your network
php artisan serve --host=0.0.0.0 --port=8000
```

The app is at `http://localhost:8000`. An Android emulator reaches your machine at
`http://10.0.2.2:8000`; a physical phone needs your computer's LAN IP address. With Herd, use the
`.test` URL instead of `php artisan serve`.

:::tip
Run `php artisan about` to see the Laravel and PHP versions, the environment, debug mode and the
cache, database, queue and session drivers in one table. `php artisan about --only=environment`
narrows it down. It is the first thing to check when the app behaves differently on another
machine.
:::

## Next steps

- [Eloquent](/laravel/eloquent): create models and migrations for your own tables.
- [Building APIs](/laravel/api): add `routes/api.php` and token authentication.
- [PostgreSQL indexes](/postgresql/indexes): keep queries fast as tables grow.
- [VS Code](/setup/vs-code): editor setup for PHP and Laravel.
