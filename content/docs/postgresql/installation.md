---
title: Installation
summary: Run PostgreSQL in Docker or install it on Windows, macOS or Linux, then learn psql, create roles and databases, and build connection strings.
---

You need a PostgreSQL server for local development and the `psql` client to talk to it. This page
covers both, then the first things to set up on any new server: an app role, a database it owns and a
connection string.

## Choose how to run it

- **Docker** (recommended for projects): one command, a pinned version per project, and nothing
  installed system-wide. Different projects can run different major versions side by side.
- **Native install**: a background service that is always running. Handy when you use PostgreSQL
  every day or can't run Docker.
- **Managed** (Supabase, Neon, AWS RDS, Google Cloud SQL): for staging and production. You still use
  `psql` and connection strings the same way.

## Docker

```bash
docker run --name pg -d -p 5432:5432 \
  -e POSTGRES_USER=app \
  -e POSTGRES_PASSWORD=devpassword \
  -e POSTGRES_DB=shop \
  -v pgdata:/var/lib/postgresql/data \
  postgres:17

# Logs, a psql shell, then stop and start again (data stays in the pgdata volume)
docker logs pg
docker exec -it pg psql -U app -d shop
docker stop pg
docker start pg
```

`POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` only take effect the first time, when the data
volume is empty. The same goes for `.sql` files you mount into `/docker-entrypoint-initdb.d`.

:::warning PostgreSQL 18 and later images
From the `postgres:18` image on, mount the volume at `/var/lib/postgresql` instead of
`/var/lib/postgresql/data`: the data now lives in a version-specific folder below it. Pin a major
version tag, and never point a newer major version at an old data volume: upgrades need
`pg_upgrade` or a dump and restore.
:::

In a project, put the database in `compose.yaml` next to your app so everyone gets the same setup
with `docker compose up -d`:

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: devpassword
      POSTGRES_DB: shop
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d shop"]
      interval: 5s
      retries: 10

volumes:
  pgdata:
```

See [Compose](/docker/compose) for health checks, `depends_on` and running your app container next to it.

## Native install

### Windows

Download the installer linked from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/).
It installs the server as a Windows service, `psql` and optionally pgAdmin, and asks for the password
of the `postgres` superuser. Then make the command-line tools available:

```powershell
# Add the client tools to PATH for this session (use your version's folder)
$env:Path += ";C:\Program Files\PostgreSQL\17\bin"
psql -U postgres -h localhost
```

To make it permanent, add the same folder to `Path` under "Edit environment variables for your account"
in Windows settings.

### macOS

Use [Postgres.app](https://postgresapp.com/) (download, move to Applications, click Initialize) or
Homebrew:

```bash
brew install postgresql@17
brew services start postgresql@17

# If psql is not found, follow the PATH hint that this prints
brew info postgresql@17
```

Homebrew creates a superuser named after your macOS account, not `postgres`, so `psql postgres` connects
you to the default database.

### Linux (Debian and Ubuntu)

Your distribution's `postgresql` package installs whatever version that release ships. For a specific
major version, add the PostgreSQL project's repository first:

```bash
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh
sudo apt install postgresql-17

# Connect as the postgres superuser (peer authentication: no password)
sudo -u postgres psql
```

## psql basics

`psql` commands that start with a backslash are handled by psql itself; everything else is SQL and
runs when you type `;`.

| Command | What it does |
| --- | --- |
| `\l` | List databases |
| `\c shop` | Connect to the database `shop` |
| `\dt` | List tables |
| `\d orders` | Describe a table: columns, indexes, constraints and foreign keys |
| `\dn` and `\du` | List schemas and roles |
| `\x` | Toggle expanded output, one column per line, for wide rows |
| `\timing` | Show how long each query takes |
| `\i file.sql` | Run the statements in a file |
| `\?` and `\h create index` | Help for psql commands and for SQL statements |
| `\q` | Quit |

## Roles and databases

Do not connect your app as the `postgres` superuser. Create a login role for it, and a database that
role owns:

```sql
create role shop_app with login password 'change-me';
create database shop owner shop_app;

-- A read-only role for reports and BI tools
create role shop_reader with login password 'change-me-too';
grant pg_read_all_data to shop_reader;   -- read every table, PostgreSQL 14 and later
```

Since PostgreSQL 15, ordinary roles can no longer create tables in the `public` schema of a database
they don't own. Making the app role the database owner is the simplest fix; your migrations then run
as that role. Use `\du` to check roles and `alter role shop_app with password '...'` to rotate a
password.

## Connection strings

Apps, ORMs and GUI tools all accept a connection URI:

```text
postgresql://shop_app:change-me@localhost:5432/shop
postgresql://shop_app:p%40ss%2Fword@db.example.com:5432/shop?sslmode=require
```

The parts are user, password, host, port and database. Percent-encode special characters in the
password (`@` becomes `%40`, `/` becomes `%2F`). Over the internet, always add `sslmode=require` or,
better, `sslmode=verify-full` with the server's CA certificate. Keep the full string in an environment
variable such as `DATABASE_URL`, never in Git (see [security](/best-practices/security)).

Laravel reads separate settings from `.env`:

```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=shop
DB_USERNAME=shop_app
DB_PASSWORD=change-me
```

`psql` and other libpq-based tools also read `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` and
`PGPASSWORD`, and a `~/.pgpass` file for passwords. Supabase shows ready-made strings under
**Connect** in the dashboard, both for direct connections and through its connection pooler.

## GUI tools

`psql` is always available, but a GUI helps you browse data and read query plans:

- **pgAdmin**: the official, free administration tool.
- **DBeaver**: free, works with PostgreSQL, MySQL and SQLite.
- **DataGrip** and **TablePlus**: paid, polished editors.
- **VS Code** extensions for PostgreSQL, if you would rather stay in the editor.
- **Supabase Studio**: the table editor and SQL editor built into every Supabase project.

Once you can connect, learn how to keep queries fast in [indexes](/postgresql/indexes).
