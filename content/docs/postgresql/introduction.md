---
title: Introduction
summary: What PostgreSQL is, how to run it in Docker and connect with psql in a few minutes, and how it fits under Supabase and Laravel.
---

PostgreSQL (or Postgres) is the database these docs default to: it runs every Supabase project, it is
a first-class choice for Laravel, and it handles everything from a side project to large production
systems. These pages cover running it, connecting to it and keeping its queries fast.

## What is PostgreSQL?

PostgreSQL is an open-source relational database with more than thirty years of development behind
it. It follows the SQL standard closely and adds what modern apps need: `jsonb` documents with indexes,
full-text search, arrays, range types, and extensions such as PostGIS for maps and pgvector for AI
embeddings. Even schema changes run inside transactions, so a failed migration rolls back cleanly.

A new major version ships every year and each one is supported for five years. Minor releases (17.1,
17.2, ...) only fix bugs and security issues, so apply them promptly; major upgrades need
`pg_upgrade` or a dump and restore.

## Getting started

:::steps
1. **Run PostgreSQL**
   The quickest way is the official Docker image. You can also use the installer for your OS; see [installation](/postgresql/installation).
2. **Connect with psql**
   `psql` is the command-line client. The image includes it, so you can use it before installing anything else.
3. **Create a database**
   Create a database for your project and connect to it with a connection string, the same way your app will.

```bash
# Start PostgreSQL 17 with a password and a named volume for the data
docker run --name pg -d -p 5432:5432 \
  -e POSTGRES_PASSWORD=devpassword \
  -v pgdata:/var/lib/postgresql/data \
  postgres:17

# Open psql inside the container as the postgres superuser
docker exec -it pg psql -U postgres

# Create a database (also works as: create database shop; inside psql)
docker exec -it pg createdb -U postgres shop

# Connect from your machine, if psql is installed locally
psql "postgresql://postgres:devpassword@localhost:5432/shop"
```
:::

Inside psql, try a first query, then `\q` to quit:

```sql
select version();

create table notes (
  id bigint generated always as identity primary key,
  body text not null,
  created_at timestamptz not null default now()
);

insert into notes (body) values ('Hello, Postgres') returning *;
```

## Core concepts

:::cards
- :download: [Installation](/postgresql/installation) Docker, installers for Windows, macOS and Linux, psql, roles, connection strings and GUI tools.
- :speed: [Indexes](/postgresql/indexes) B-tree, composite, partial and GIN indexes, EXPLAIN, and adding indexes without downtime.
:::

How PostgreSQL organizes things:

- **Cluster.** One running server, with one data directory and one port (5432 by default).
- **Database.** A cluster holds several databases. A connection is always to one database, and you
  can't join tables across databases.
- **Schema.** A namespace inside a database. Tables go in `public` unless you say otherwise; Supabase
  keeps its own tables in schemas such as `auth` and `storage`.
- **Role.** Users and groups are both roles. A role with `login` can connect; privileges are granted
  to roles.
- **MVCC and vacuum.** An update writes a new version of the row, so readers never block writers.
  Autovacuum cleans up the old versions in the background; leave it on.

## Why PostgreSQL

- **Correctness first.** Constraints, transactions and strict types catch bad data at write time.
- **One database for most needs.** Relational data, JSON, full-text search and queues
  (`for update skip locked`) before you reach for another service.
- **Extensions.** `pg_stat_statements` shows your slowest queries, `pg_trgm` speeds up fuzzy search,
  `pgvector` stores embeddings.
- **No lock-in.** It is open source under a permissive license, and every major cloud offers it.

For data stored on the phone itself, a Flutter app uses SQLite instead; PostgreSQL lives on a server.

## How it fits with your stack

- **Supabase** is PostgreSQL plus auth, an API and storage. Everything on these pages applies to your
  Supabase database. See [Supabase](/supabase/introduction).
- **Laravel** connects with `DB_CONNECTION=pgsql` and the usual `DB_*` settings. See
  [Laravel installation](/laravel/installation).
- **Docker Compose** runs PostgreSQL next to your app in development. See
  [Compose](/docker/compose).
- **SQL** is how you talk to it. The [SQL pages](/sql/introduction) cover queries and schema design.

## Next steps

- [Installation](/postgresql/installation): install it properly, create roles and connect from apps.
- [Indexes](/postgresql/indexes): make slow queries fast and read `explain` output.
- [Querying](/sql/querying): the SQL you will run against it every day.
