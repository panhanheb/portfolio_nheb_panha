---
title: Introduction
summary: What Docker is, how to install it and run your first containers, and how images, containers and volumes fit together.
---

Docker packages an app together with everything it needs to run, so it behaves the same on your laptop, a teammate's machine, CI and the server. In these docs you use it to start PostgreSQL or Redis in seconds without installing them, to give a Nuxt, Laravel or Dart server a reproducible build, and to run a whole stack with one command.

## What is Docker?

Docker runs apps in containers: isolated processes with their own filesystem, network and process list that share the host's kernel. There is no guest operating system to boot, so a container starts in about a second and weighs a fraction of a virtual machine. A container is created from an image, a read-only template that a `Dockerfile` describes and a registry such as Docker Hub distributes.

On Windows and macOS you install Docker Desktop, which runs the Docker Engine in a small Linux VM (on Windows through WSL 2) and bundles the CLI, Compose and BuildKit. On Linux you install Docker Engine directly. Docker Desktop is free for personal use, education and small businesses; larger companies need a paid subscription, while Docker Engine on Linux is open source.

## Getting started

:::steps
1. **Install Docker**
   On Windows or macOS install [Docker Desktop](https://docs.docker.com/get-started/get-docker/) and start it once. On Linux follow the [Docker Engine instructions](https://docs.docker.com/engine/install/) for your distribution.
2. **Run hello-world**
   `docker run hello-world` downloads a tiny image and prints a message: proof that the CLI, the engine and the registry all work.
3. **Run a real service**
   Start PostgreSQL in the background with a port mapping and a named volume, then connect from your app or a database client on `localhost:5432`, or with `psql` inside the container.

```bash
# Check the CLI, the engine and Compose
docker version
docker compose version

# Pull and run a test image
docker run hello-world

# PostgreSQL on localhost:5432, data kept in the "pgdata" volume
docker run -d --name pg \
  -e POSTGRES_PASSWORD=devpassword \
  -p 127.0.0.1:5432:5432 \
  -v pgdata:/var/lib/postgresql \
  postgres:18

# Is it running? Then open psql inside it
docker ps
docker exec -it pg psql -U postgres
```
:::

:::note Linux without sudo
On Linux, add yourself to the `docker` group with `sudo usermod -aG docker $USER`, then log out and back in. Membership in that group is equivalent to root access on the machine, so only add accounts you trust.
:::

## Core concepts

:::cards
- :deployed_code: [Dockerfile](/docker/dockerfile) Write small, cache-friendly images with multi-stage builds and a non-root user.
- :hub: [Compose](/docker/compose) Run your app, PostgreSQL and Redis together from one compose.yaml.
:::

## Images, containers and volumes

### Images

An image is a stack of read-only layers plus settings such as the command to run. Its name is `repository:tag`, for example `postgres:18` or `node:24-alpine`. Pull images from Docker Hub or another registry such as GitHub's `ghcr.io`, and pin at least a major version: `latest` changes under you without warning.

### Containers

A container is a running (or stopped) instance of an image with a thin writable layer on top. Treat containers as disposable: removing one deletes everything it wrote, except what lives in a volume. To upgrade, you pull a new image and replace the container rather than updating it in place.

### Volumes and bind mounts

A named volume (`-v pgdata:/var/lib/postgresql`) is storage that Docker manages and that outlives any container, which is where database data belongs. A bind mount (`-v "$(pwd)/src:/app/src"`) maps a folder from your machine into the container, which suits source code during development.

:::warning Mount the right PostgreSQL path
From PostgreSQL 18 the official image keeps its data under `/var/lib/postgresql`, so mount the volume there. For 17 and older the path is `/var/lib/postgresql/data`. Mounting the wrong one stores the data inside the container, and it is lost when the container is removed.
:::

### Ports and networks

`-p 127.0.0.1:5432:5432` publishes container port 5432 on your machine's port 5432, reachable only from your machine; leave out `127.0.0.1:` and it is open to your network too. Containers on the same Docker network reach each other by name, without published ports; Compose sets that network up for you.

### Everyday commands

| Command | What it does |
|---|---|
| `docker ps -a` | List containers, stopped ones included |
| `docker image ls` | List images and their sizes |
| `docker logs -f pg` | Follow a container's output |
| `docker stop pg` and `docker start pg` | Stop and start a container, keeping its data |
| `docker rm pg` | Remove a stopped container |
| `docker volume ls` | List volumes |
| `docker system df` | Show the space used by images, containers, volumes and build cache |
| `docker system prune` | Remove stopped containers, unused networks, dangling images and build cache |

`docker system prune` leaves volumes alone unless you add `--volumes`, so your databases survive a cleanup.

## Next steps

- [Dockerfile](/docker/dockerfile): build your own images with layer caching and multi-stage builds.
- [Compose](/docker/compose): describe the app and its database in one file and start them together.
- [PostgreSQL installation](/postgresql/installation): other ways to run PostgreSQL and connect to it.
- [Laravel installation](/laravel/installation): a PHP project that pairs well with a containerized database.
- [GitHub Actions](/git/github-actions): build and test on every push.
- [Security](/best-practices/security): handle passwords and keys outside your images.
