---
title: Dockerfile
summary: Write Dockerfiles that build fast and produce small, safe images, with cached layers, multi-stage builds, a non-root user and no secrets.
---

A `Dockerfile` is the recipe for an image: a base image, then instructions that copy files and run commands, each adding a layer. A good one rebuilds in seconds when only your code changed, produces an image that holds just what runs in production, and never contains a password. Running `docker init` in a project generates a starting `Dockerfile`, `compose.yaml` and `.dockerignore` that you can shape with the rules below.

## Choose a base image

Start from an official image (marked Docker Official Image on Docker Hub) and pin at least the major version, for example `node:24-alpine` rather than `node:latest`. Most official images come in several variants:

| Variant | Example | Trade-off |
|---|---|---|
| Default (Debian) | `node:24` | Largest; compilers and common tools included, handy for a build stage |
| Slim | `node:24-slim` | Debian with the minimum packages; a safe default for running apps |
| Alpine | `node:24-alpine` | Smallest; uses musl instead of glibc, so some prebuilt native binaries fail or need extra packages |
| Scratch or distroless | `scratch` | No shell or package manager; tiny attack surface, but nothing to debug with |

If an Alpine image gives you odd errors from a native module (image processing, database drivers), switch that stage to `-slim` before you dig further.

## Order layers for the cache

Each instruction makes a layer, and Docker reuses cached layers until it reaches the first instruction whose inputs changed; everything after that is rebuilt. Copy the files that change least first:

```dockerfile
# Slow: any change to the source reinstalls every dependency
COPY . .
RUN npm ci

# Fast: dependencies are reinstalled only when the lockfile changes
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
```

### .dockerignore

`COPY . .` sends the whole folder to the builder unless a `.dockerignore` excludes parts of it. Keep dependencies, build output, Git history and local secrets out: builds get faster, your machine's `node_modules` cannot overwrite the ones installed in the image, and `.env` stays out of the layers.

```text
node_modules
.nuxt
.output
.git
.env
.env.*
!.env.example
Dockerfile
.dockerignore
```

## Multi-stage builds

A multi-stage build compiles in one stage and copies only the result into a small final stage. Compilers, dev dependencies and source code stay behind and never ship.

### A Nuxt app

`nuxt build` writes a self-contained server to `.output`, so the runtime stage needs nothing else from the build. It runs as the `node` user that the official Node images include, and checks a health route such as one written with [server routes](/nuxt/server-routes):

```dockerfile
# syntax=docker/dockerfile:1

# Build stage: all dependencies and the source
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

# Runtime stage: only the built server
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
```

The `--mount=type=cache` option keeps npm's download cache between builds, so even a changed lockfile installs quickly.

### A Dart server

The official Dart image compiles the server ahead of time and ships it on `scratch`, together with only the system libraries and files the Dart runtime needs:

```dockerfile
FROM dart:stable AS build
WORKDIR /app
COPY pubspec.* ./
RUN dart pub get
COPY . .
RUN dart pub get --offline
RUN dart build cli --target bin/server.dart -o output

# Runtime: the compiled server and the files from /runtime/, nothing else
FROM scratch
COPY --from=build /runtime/ /
COPY --from=build /app/output/bundle/ /app/
EXPOSE 8080
CMD ["/app/bin/server"]
```

There is no shell in this image, so you cannot `docker exec` into it; debug with the build stage instead (`docker build --target build .`). Whatever the language, the server must listen on `0.0.0.0`, not `localhost`, or nothing outside the container can reach it.

## Configure the container

### ENV and ARG

`ARG` is a build-time variable (`docker build --build-arg NODE_VERSION=26 .`) and is gone when the container runs; declared before `FROM`, it can choose the base image. `ENV` is stored in the image and visible to the running app, and `docker run -e` or Compose can override it.

```dockerfile
ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-alpine
```

### EXPOSE, CMD and ENTRYPOINT

`EXPOSE 3000` only documents the port; you publish it with `docker run -p` or Compose. `CMD` is the default command, replaced by anything you type after the image name in `docker run`. `ENTRYPOINT` is the program that always runs, with `CMD` passed to it as arguments, which suits a wrapper script that runs migrations and ends with `exec "$@"` to start the server.

Write both in exec form, as a JSON array. The shell form (`CMD node server.mjs`) runs your app under `/bin/sh -c`, which does not pass on the `SIGTERM` from `docker stop`, so the app is killed after the timeout instead of shutting down cleanly.

### Healthchecks

`HEALTHCHECK` runs a command inside the container on a schedule. `docker ps` then shows the container as `healthy` or `unhealthy`, and Compose can wait for a healthy service before starting the ones that depend on it. Plain Docker only reports the status: it does not restart an unhealthy container.

### Run as a non-root user

Containers run as root unless you say otherwise, which makes any break-out from the container far more serious. Use the user an image provides (`node` in the Node images) or create one; on Alpine:

```dockerfile
RUN addgroup -S app && adduser -S -G app app
USER app
```

## Keep images small and secrets out

- Use multi-stage builds and copy only the built output into the final stage.
- Install system packages and clean up in the same `RUN`: `apk add --no-cache curl`, or `apt-get install -y --no-install-recommends` followed by `rm -rf /var/lib/apt/lists/*`. A file deleted in a later layer still takes space in the earlier one.
- Check the size with `docker image ls`, and find the instruction that added the weight with `docker history myapp:1.0`.

```bash
# Build and tag, then run with runtime settings from a local file
docker build -t myapp:1.0 .
docker run --rm -p 3000:3000 --env-file .env myapp:1.0
```

:::warning Never bake secrets into an image
Anything in a layer can be read by everyone who can pull the image: a copied `.env`, `ARG` and `ENV` values, even a token used in one `RUN` and deleted in the next. Pass runtime secrets when the container starts (`--env-file`, Compose, your host's secret store), and build-time secrets through a BuildKit secret mount, which is never written to a layer.
:::

```dockerfile
# NPM_TOKEN exists only while this RUN executes; .npmrc reads it as ${NPM_TOKEN}
RUN --mount=type=secret,id=npm_token,env=NPM_TOKEN npm ci
```

```bash
# Hand over the secret from an environment variable of your shell or CI job
docker build --secret id=npm_token,env=NPM_TOKEN -t myapp:1.0 .
```

See [Security](/best-practices/security) for where secrets should live instead, and [Compose](/docker/compose) to run the image next to its database.
