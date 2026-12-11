---
title: Compose
summary: Define your app, PostgreSQL and Redis in one compose.yaml and run the whole stack with docker compose up, with healthchecks and named volumes.
---

Docker Compose describes an app made of several containers in one YAML file: which images to run or build, their ports, settings and storage, and the order they start in. One `docker compose up -d` then starts the whole stack on any machine with Docker. Compose v2 is part of Docker Desktop and the Docker Engine packages, and you call it as `docker compose`, with a space.

## A compose.yaml for an app and its database

Put `compose.yaml` at the root of the project. This one builds the app from its [Dockerfile](/docker/dockerfile) and runs PostgreSQL, Redis and, on request, Adminer:

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    env_file: .env
    environment:
      DATABASE_URL: postgres://app:${POSTGRES_PASSWORD}@db:5432/app
      REDIS_URL: redis://redis:6379
    depends_on:
      db:
        condition: service_healthy
        restart: true
      redis:
        condition: service_started

  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}
      POSTGRES_DB: app
    ports:
      - "127.0.0.1:5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s

  redis:
    image: redis:8-alpine
    volumes:
      - redisdata:/data

  adminer:
    image: adminer
    ports:
      - "127.0.0.1:8080:8080"
    profiles: [tools]

volumes:
  pgdata:
  redisdata:
```

The file has no `version:` key: it is obsolete, and Compose ignores it with a warning. Run `docker compose config` to see the file with every variable filled in, which is the quickest way to find a typo.

## Ports and environment

- **Ports** are `"HOST:CONTAINER"`. Quote them, since YAML can read some unquoted `xx:yy` values as numbers. Prefix `127.0.0.1:` for anything only you should reach, like the database: without it, the port is open to your whole network.
- **`environment`** sets variables in the container. `${POSTGRES_PASSWORD}` is filled in by Compose from your shell or from a `.env` file next to `compose.yaml`, and `${VAR:?message}` stops with that message if the variable is missing.
- **`env_file`** loads every line of a file into the container, which keeps the long list of app settings out of `compose.yaml`.

```ini
# .env: local values only, never committed (commit .env.example instead)
POSTGRES_PASSWORD=change-me-locally
NUXT_API_SECRET=replace-with-a-long-random-string
```

The `$$` in the healthcheck escapes the dollar sign, so Compose leaves `${POSTGRES_USER}` alone and the shell inside the container expands it.

## Networks, volumes and startup order

### Services find each other by name

Compose puts all services on one network, where each service name is a hostname. Inside the `app` container the database is `db:5432`; `localhost` there means the app container itself. From your machine, you reach the database through the published port, `localhost:5432`.

### Named volumes keep the data

`pgdata` and `redisdata` are named volumes: they survive `docker compose down`, rebuilds and image upgrades. From PostgreSQL 18 the volume goes on `/var/lib/postgresql`; for 17 and older use `/var/lib/postgresql/data`. See [PostgreSQL installation](/postgresql/installation) for connecting to it with a client.

### Wait for a healthy database

`depends_on` alone only waits for the other container to start, not for PostgreSQL to accept connections. With `condition: service_healthy`, Compose starts `app` only once the `pg_isready` healthcheck passes, and `restart: true` restarts `app` when Compose restarts `db`. The other conditions are `service_started` and `service_completed_successfully`, the last one for one-off jobs such as migrations. Your app should still retry its database connection, because a database can also restart while the app runs.

## Everyday commands

```bash
# Build what is needed and start everything in the background
docker compose up -d
# Rebuild the app image after changing the Dockerfile or dependencies
docker compose up -d --build

# Status, and the logs of one service (Ctrl+C stops following)
docker compose ps
docker compose logs -f app

# A shell command inside a running service
docker compose exec db psql -U app -d app
# A one-off container that is removed afterwards
docker compose run --rm app node --version

# Stop and remove the containers and the network; volumes stay
docker compose down
```

:::warning `down -v` deletes your data
`docker compose down -v` also removes the named volumes, so the PostgreSQL database and everything in Redis are gone. Use it only when you want a clean start, and dump anything you need first: `docker compose exec -T db pg_dump -U app app > backup.sql`.
:::

## Dev overrides and profiles

### compose.override.yaml

When you run `docker compose` without `-f`, it reads `compose.yaml` and then merges `compose.override.yaml` on top, if it exists. Put development-only settings there: the build stage with dev dependencies, the dev server and your source code mounted into the container.

```yaml
# compose.override.yaml: local development only
services:
  app:
    build:
      context: .
      target: build
    command: npx nuxi dev --host 0.0.0.0
    volumes:
      - .:/app
      - /app/node_modules
```

The second volume keeps the `node_modules` installed in the image from being hidden by your own folder. On Windows, keep the project inside the WSL file system so file changes reach the container quickly.

For production, list the files yourself, which skips the override: `docker compose -f compose.yaml -f compose.prod.yaml up -d`.

### Profiles

A service with `profiles` starts only when one of its profiles is enabled; services without `profiles` always start. Adminer above is in the `tools` profile:

```bash
# Start the stack plus Adminer on http://localhost:8080
docker compose --profile tools up -d
# Or enable the profile for every command in this shell
export COMPOSE_PROFILES=tools
```

In Adminer, log in with system `PostgreSQL`, server `db`, and the user and password from `.env`. For a Laravel API the same pattern applies: swap the `app` service for your PHP image and point `DB_HOST` at `db`, as in [Laravel installation](/laravel/installation). Keep real passwords out of these files, as [Security](/best-practices/security) explains.
