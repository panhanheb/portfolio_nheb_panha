# Nheb Panha Skills Registry

The skills registry is part of this Nuxt app. It is served on `skill.<domain>` (https://skill.nhebpanha.cyou), next to the portfolio on `<domain>` and `km.<domain>`. This file covers how it works, how to set it up, how to test it, and how to release the CLI.

| Piece | Where | What it does |
| --- | --- | --- |
| Skills repository | GitHub [`panhanheb/myskill`](https://github.com/panhanheb/myskill) (a copy of its skills in `packages/nhebpanha-skills/` is the test fixture) | The source of truth: `skills/<name>/SKILL.md` + references, a generated `registry/skills.json`, and CI that validates every push |
| Website | `app/pages/skills/**` | Marketplace, skill pages, search, docs, about, developer dashboard |
| API | `server/api/skills/**`, `server/api/registry/**` | Public read API, admin curation and publishing, GitHub webhook, install counts |
| CLI | `packages/cli/` (npm: `panha-skills`) | `npx panha-skills search / list / info / add / update / remove / agents / dashboard` |
| Shared code | `shared/*.ts` | Validators and formats used by the site, the API and the CLI alike |
| Database | Cloudflare D1 `panha` (`migrations/0001_init.sql`) | Dashboard-authored skills, categories, curation, accounts, favorites, installed lists, install counts |

GitHub stores the skill files. The database stores only what GitHub can't: who favorited what, install counts, curation switches, and skills written in /admin before they are published to GitHub.

---

## 1. Architecture

```mermaid
flowchart LR
  subgraph GitHub["GitHub: panhanheb/myskill"]
    Repo["skills/&lt;name&gt;/SKILL.md<br/>references/, CHANGELOG.md"]
    Index["registry/skills.json<br/>(built by CI)"]
    CI["Actions: validate on PR,<br/>rebuild index on push"]
  end

  subgraph Worker["Cloudflare Worker (Nuxt / Nitro)"]
    Snap["Repo snapshot<br/>(codeload tarball, in memory)"]
    Reg["Merged registry<br/>GitHub > database > bundled"]
    API["/api/skills, /api/registry"]
    Me["/api/me (signed in)"]
    Hook["/api/github/webhook"]
    Tele["/api/telemetry/install"]
  end

  subgraph D1["Cloudflare D1"]
    DB[("skills, categories,<br/>skill_curation, skill_installs,<br/>users, skill_favorites, user_installed_skills")]
  end

  Site["skill.nhebpanha.cyou<br/>(Vue SPA)"]
  CLI["npx panha-skills"]
  Agents[".claude/skills, .agents/skills,<br/>.cursor/skills, ..."]

  Repo --> CI --> Index
  Repo -- "push" --> Hook --> Snap
  Repo -- "tar.gz" --> Snap --> Reg
  DB --> Reg --> API --> Site
  Site -- "favorites, installed" --> Me --> DB
  CLI -- "raw index + tar.gz" --> GitHub
  CLI -- "anonymous count" --> Tele --> DB
  CLI --> Agents
```

### Reading GitHub without hitting rate limits

The Worker never lists files through the REST API. It downloads the whole repository as one archive from `codeload.github.com/<repo>/tar.gz/<branch>`. That endpoint has no API quota, and the commit id is in the archive header. The archive is unpacked in memory (`shared/tar.ts`), and only `skills/**` and `registry/skills.json` are kept. The snapshot is served stale-while-revalidate:

- **With `NUXT_GITHUB_TOKEN`:** one conditional request (ETag) every 60 s checks whether the branch moved. A `304` response costs nothing.
- **Without a token:** the archive is downloaded again at most every 5 minutes.
- **With the webhook:** a push refreshes it at once.
- **On failure:** the last good snapshot keeps being served, and /admin shows the error.

Every `skills/*/SKILL.md` becomes a skill, whether or not `registry/skills.json` lists it yet. New skills appear before CI has rebuilt the index. Each file is checked by `server/utils/githubRegistry.ts`:

- valid UTF-8
- a valid frontmatter whose `name` matches the folder
- safe relative paths
- allowed file types
- size limits

Invalid skills are left out and listed in /admin.

### Merging sources

`server/utils/skillRegistry.ts` builds the registry with a 30 s cache. The cache is cleared when the snapshot changes.

1. **GitHub skills** come first. They are `installable`: the CLI can install them.
2. **Database skills** (written in /admin) are added for slugs GitHub doesn't have. If the database isn't set up, the bundled `agent/*.md` files are used instead.
3. **`skill_curation`** applies the admin's *featured* override and *hidden* switch.
4. **Stats** come from one query over `skill_installs` and `skill_favorites`: installs, installs in the last 7 days, and favorites. All four reads go to D1 in one batch.

### The CLI

The CLI reads `raw.githubusercontent.com/<repo>/<ref>/registry/skills.json` for search, list and info. It downloads the same tarball for installs. Neither uses the GitHub API, and no token is needed. Each install:

1. Every path in the archive is checked (`shared/skillPath.ts`). Links, `..`, absolute paths, hidden files and unknown file types are dropped.
2. `SKILL.md` is validated (`shared/skillFormat.ts`, the same code as the site and CI).
3. For each chosen agent, the skill folder is written to a temporary sibling folder with mode `0644`, then swapped in with one rename. Nothing downloaded is ever executed.
4. An existing folder is replaced only when the lockfile shows it is an unchanged earlier install. Otherwise the CLI asks first, or needs `--force`. Symbolic links are never written through or deleted.
5. The lockfile records the version, commit, the folder per agent and a SHA-256 of every file. `update` and `remove` use it to detect local edits.

Agent folders come from one table, `shared/agents.ts`, used by the CLI, the website's install panel and the docs page. Supporting a new agent means adding one entry:

| Agent | `--agent` | Project | Global |
| --- | --- | --- | --- |
| Claude Code | `claude-code` | `.claude/skills` | `~/.claude/skills` (or `$CLAUDE_CONFIG_DIR/skills`) |
| OpenAI Codex | `codex` | `.agents/skills` | `~/.agents/skills` |
| Cursor | `cursor` | `.cursor/skills` | `~/.cursor/skills` |
| OpenCode | `opencode` | `.opencode/skills` | `~/.config/opencode/skills` (or `$XDG_CONFIG_HOME/opencode/skills`) |
| GitHub Copilot | `github-copilot` | `.github/skills` | `~/.copilot/skills` (or `$COPILOT_HOME/skills`) |
| Gemini CLI | `gemini-cli` | `.gemini/skills` | `~/.gemini/skills` |
| Other agents | `universal` | `.agents/skills` | `~/.agents/skills` |

---

## 2. Folder structure

```text
shared/
  agents.ts            agent adapters (folders, detection)
  registry.ts          repo/ref validation, skills.json format, URLs, install commands, changelogs
  skillFormat.ts       SKILL.md parser + checkSkillFile() (Agent Skills spec rules)
  skillPath.ts         safe relative paths, allowed file types, size limits
  tar.ts               bounded tar reader (Worker and CLI)
  semver.ts            version comparison
  installedLink.ts     codec for the `panha-skills dashboard` import link
  skills.ts            API types (SkillSummary, SkillDetail, RegistryStatus, ...)
server/
  utils/github.ts          snapshot download/cache, Git Data API commits, webhook signature check
  utils/githubRegistry.ts  snapshot -> validated skills + issues for /admin
  utils/skillRegistry.ts   merge GitHub + database + curation + stats; search, sort, related
  utils/auth.ts            sessions, admin passwords, GitHub sign-in (requireAdmin, requireUser)
  utils/rateLimit.ts       per-IP sliding window (+ optional Cloudflare rate-limit binding)
  middleware/rateLimit.ts  limits per route group
  api/skills/              public list/detail/download (+ admin CRUD)
  api/skills/[slug]/github.post.ts   admin: publish a dashboard skill to GitHub
  api/auth/                sign-in (password, GitHub), session, sign-out
  api/me/                  a signed-in user's favorites and installed skills
  api/registry/            public registry JSON; admin status, refresh, curation, delete-from-GitHub
  api/github/webhook.post.ts         push webhook (HMAC-verified)
  api/telemetry/install.post.ts      anonymous CLI install counts
app/
  pages/skills/            index, [slug], search, docs, about,
                           dashboard/{index,installed,favorites}
  components/registry/     InstallPanel, CommandLine, FavoriteButton, Pagination, SignIn, UserMenu, DashboardNav
  components/admin/GitHubRegistry.vue   /admin → Skills: repository status and curation
  composables/             useAgentSkills, useSkillsAuth, useSkillFavorites, useInstalledSkills, useClipboard
packages/
  cli/                     the panha-skills npm package (see packages/cli/README.md)
  nhebpanha-skills/        starting content of the GitHub skills repository (also the test fixture)
tests/                     unit tests (shared validators, GitHub reader, skills repo check)
```

---

## 3. Database

The tables are in Cloudflare D1 (binding `DB`), created by `migrations/0001_init.sql`: `npm run db:migrate` for production, `npm run db:migrate:local` for the dev server. The browser never talks to D1. Every read and write goes through the Worker, which checks the session first:

| Table | Purpose | Who can change it (checked in the Worker) |
| --- | --- | --- |
| `skills`, `skill_versions`, `skill_categories`, `skill_tags` | Skills written in the dashboard, with their versions; `files` holds a skill's extra text files as JSON `{ path, content }` | Admins (`requireAdmin`) |
| `skill_curation (slug, featured, hidden)` | Admin overrides for any skill, including GitHub ones | Admins |
| `skill_installs (slug, source, agents, created_at)` | One row per CLI install or site download | Validated insert by `/api/telemetry/install` and downloads |
| `users` | GitHub accounts that signed in on the skills site | Created by the GitHub sign-in |
| `skill_favorites (user_id, slug)` | A signed-in user's favorites, at most 500 | That user (`/api/me/favorites`) |
| `user_installed_skills (user_id, slug, agent, scope, version)` | A user's imported installed list, at most 300 rows | That user (`/api/me/installed`) |

Admin rights come only from `admin_users`: an admin signs in with its email and password, or with a GitHub account whose verified email is listed there. Any GitHub account can sign in to the skills site, and gets nothing beyond its own favorites and installed rows.

---

## 4. Setup

### 4.1 The skills repository

The registry reads the public repository [`panhanheb/myskill`](https://github.com/panhanheb/myskill), branch `main`: `skills/<name>/SKILL.md` plus references, and the index `registry/skills.json`. Edit skills there. To serve another repository, set `NUXT_PUBLIC_SKILLS_REPO` (4.2); it must be public and have the same layout, or the server logs `[skills] GitHub (<repo>@<branch>): GitHub has no public repository …` and the site shows only dashboard-authored skills.

`packages/nhebpanha-skills/` is an older copy of those skills with an index builder, CI, schema and README. The tests use it as their fixture; the site never serves it.

The workflow commits the rebuilt index itself; its job asks for `contents: write`. If you protect `main`, allow GitHub Actions to push to it, or change the workflow to open a pull request instead.

### 4.2 Environment variables

Set these in `.env` locally and under **Worker → Settings → Variables and Secrets** in Cloudflare. Mark the token and webhook secret as *Secret*.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NUXT_PUBLIC_SKILLS_REPO` | no | `owner/name` of the skills repository (default `panhanheb/myskill`; `off` disables GitHub) |
| `NUXT_PUBLIC_SKILLS_BRANCH` | no | Branch to serve (default `main`) |
| `NUXT_GITHUB_TOKEN` | recommended | Fine-grained token for **only** the skills repository. *Contents: Read* gives cheap update checks; *Contents: Read and write* enables /admin's "Publish to GitHub" and "Remove from GitHub". Server-only, never sent to the browser |
| `NUXT_GITHUB_WEBHOOK_SECRET` | recommended | Secret shared with the repository's push webhook. Without it the webhook route answers 404 |
| `NUXT_GITHUB_CLIENT_ID`, `NUXT_GITHUB_CLIENT_SECRET` | for accounts | The GitHub OAuth app for "Continue with GitHub" (4.4). Mark the secret as *Secret* |

### 4.3 Webhook (instant updates)

In the skills repository, go to **Settings → Webhooks → Add webhook** and fill in:

- **Payload URL:** `https://skill.nhebpanha.cyou/api/github/webhook`
- **Content type:** `application/json`
- **Secret:** the value of `NUXT_GITHUB_WEBHOOK_SECRET`
- **Events:** *Just the push event*

GitHub sends a `ping` first, and the route answers `pong`. The signature is verified with HMAC-SHA256 before the body is read as JSON. Pushes to other branches or repositories are ignored.

### 4.4 Developer accounts (dashboard sync)

Favorites and the installed list work without an account, stored in the browser. To sync them across devices:

1. **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.** Homepage URL `https://nhebpanha.cyou`, callback URL `https://nhebpanha.cyou/api/auth/github/callback`. GitHub accepts the same path on subdomains, so this one app serves `skill.`, `doc.`, `km.` and `/admin`. For local work, make a second app with `http://localhost:3000/api/auth/github/callback`.
2. Put its client id and a new client secret in `NUXT_GITHUB_CLIENT_ID` and `NUXT_GITHUB_CLIENT_SECRET` (4.2).

The sign-in asks GitHub for `read:user` and `user:email` and keeps only the login, name, avatar and verified emails. Each site has its own session cookie (HttpOnly, 30 days). Without the OAuth app the site says accounts aren't available, and everything keeps working in the browser.

### 4.5 Optional: Cloudflare rate-limit binding

The API limits requests per IP in memory per Worker isolate, which is enough for one region. For a global limit, add a [Workers Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) named `RATE_LIMITER` in `wrangler.jsonc`. `server/utils/rateLimit.ts` uses it when present:

```jsonc
"ratelimits": [
  { "name": "RATE_LIMITER", "namespace_id": "1001", "simple": { "limit": 300, "period": 60 } }
]
```

---

## 5. Managing skills (/admin → Skills)

The **GitHub registry** card shows:

- the repository, the commit being served, and when it was read
- whether the token and webhook are configured, and the GitHub API quota left
- every problem found in the repository (invalid frontmatter, unsafe files, a stale index)

For each skill you can:

- set **Featured** (auto / yes / no)
- switch **Listed** off, to hide the skill from lists, search and the sitemap while keeping its page reachable
- **Edit** (pencil), which copies the skill and its text files into the dashboard as a draft, so you can change it there (see below)
- **Remove from GitHub**, which deletes the folder in one commit; people who installed the skill keep their copy

The **Written in the dashboard** list is the database editor: drafts, versions, categories. **Publish to GitHub** commits the skill's `SKILL.md`, its files and a new `CHANGELOG.md` entry, taken from the version's change notes, to `skills/<slug>/` in one commit. The commit fails cleanly if the branch moved meanwhile. The skill becomes installable at once, and CI adds it to the index.

### Reference files

A skill can carry more than `SKILL.md`. Keep `SKILL.md` short and put the details in reference documents that agents read only when the task needs them; `SKILL.md` must say when to read each one:

```
skills/flutter-development/
  SKILL.md                      "Read references/navigation.md when adding routes or deep links."
  CHANGELOG.md
  references/navigation.md
  references/networking.md
```

In the editor, the **Files** tab holds them:

- **New file** or **Upload** (or drop files on the tab). Uploads go to `references/<name>`; an existing file is only replaced after asking.
- Each file is checked as you type, with the same rules as the server and the CLI: safe relative paths, text types only, no `SKILL.md` or `CHANGELOG.md` (those come from the form and the version notes), at most 50 files of 256 KB each and 2 MB in all.
- A file that `SKILL.md` never mentions gets a warning, because agents would never read it. **Mention in SKILL.md** adds it to a `## References` section.
- Every version in **History** keeps its files, and **Restore** brings them back.

Images and PDFs can't be stored in the dashboard. Add them in the repository; publishing never deletes them.

To edit a skill that lives on GitHub, such as `flutter-development`:

1. Click **Edit** on its row in the GitHub registry card. The skill and its text files are copied into the dashboard as a draft, and the site keeps serving the GitHub version. If the dashboard already has an older copy, you are asked before it is replaced; History keeps the old one.
2. Change it, raise the version, write what changed, and save.
3. Choose **Publish to GitHub** from its menu. You first see what the commit will do: new, changed, deleted and unchanged files. Nothing is committed until you confirm. Unchanged files aren't rewritten. Text files that the skill no longer has are deleted, and images and PDFs are always kept. `license` and `compatibility` in the repository's `SKILL.md` are kept.

A skill whose text files the dashboard can't hold (not UTF-8, or over the limits) isn't copied; edit that one in the repository.

Releasing a new version of a GitHub skill:

1. Raise `metadata.version`.
2. Add a `## [x.y.z] - YYYY-MM-DD` section to `CHANGELOG.md`.
3. Push.

The site shows the new version within a minute, and `npx panha-skills update` picks it up.

---

## 6. Security

| Requirement | How |
| --- | --- |
| Validate GitHub content | `checkSkillFile()` on every SKILL.md (site, CI, CLI); strict UTF-8; `unsafeSkillPath()` on every file; per-file, per-skill and archive size caps; bounded tar and gzip readers |
| Never execute downloaded instructions | The CLI only writes files (mode 0644) and never runs anything it downloads. The one process it can start is the system's browser opener for `add --live` (`explorer.exe`, `open` or `xdg-open`, no shell), given only the live view's own `http://127.0.0.1:<port>/<token>/` URL; `BROWSER=none` turns that off. Scripts are flagged in the CLI output and on the skill page. The site renders Markdown with raw HTML escaped |
| Prevent directory traversal | Path rules reject `..`, absolute and drive paths, backslashes, hidden and device names. Every write is checked to stay inside the skill folder, and the skill folder inside the agent folder. Lockfile paths are never trusted for deletes: folders are recomputed from the agent table |
| Avoid overwriting without permission | Lockfile hashes detect local edits. A confirmation prompt or `--force` is required. `--yes` alone never overwrites edited or foreign folders. In /admin, "Publish to GitHub" shows the files it will add, change and delete before committing, and never deletes binary files; replacing a dashboard copy with the GitHub version asks first |
| Files written in /admin | The same path rules as the CLI (`shared/skillFiles.ts`, checked in the editor and again on the server). Text types only, size and count limits. Served from `/api/skills/<slug>/files/...` as `text/plain` with `nosniff` and a sandboxing CSP, so a stored `.html` or `.svg` can't run |
| Validate YAML frontmatter | The parser reports duplicate keys, tabs, bad indentation and non key-value lines as errors |
| No arbitrary shell | The server has no shell access. The CLI never runs a shell. The skills repo's index builder calls `git` with `execFileSync` (no shell) |
| Protect admin endpoints | `requireSkillAdmin()` and `requireAdmin()` check the session cookie (only its SHA-256 is stored) against `admin_users`. Every SQL value is bound; table and column names come from fixed lists (`server/utils/adminTables.ts`). Writes from another site's page are refused (`server/middleware/sameOrigin.ts`) |
| Passwords | PBKDF2-SHA256, 100,000 iterations (the Workers maximum), random salt; compared in constant time. A wrong email and a wrong password take the same time and get the same answer |
| Rate limiting | `server/middleware/rateLimit.ts`, per IP: 10/min for password sign-in and changes; 20/min for chat and contact; 30/min for telemetry, uploads and admin GitHub actions; 60/min for other sign-in routes, chat replies, account writes, skill writes and the webhook; 300/min for everything else. Over the limit: `429` with `Retry-After` |
| Never expose secrets | The GitHub token and webhook secret live in server-only `runtimeConfig`, never under `public`, and are never logged. GitHub authentication failures come back as a plain `502` |
| Live view (`add --live`) | A read-only page served by the CLI on `127.0.0.1` and a free port, nowhere else. Every URL starts with a random 128-bit token; the `Host` header must be `127.0.0.1` or `localhost` (no DNS rebinding); GET only; a CSP of `default-src 'none'` plus its own script and styles; event text is written with `textContent`. It stops when the command ends |
| Live install preview (skills home page) | Runs in the visitor's browser on this site's own API (`/api/registry`, `/api/skills/<slug>` and its `.md`), read-only, with the same checks as the CLI (`checkSkillFile`, safe paths). Downloaded files are only parsed: never run, never rendered as HTML. It can't write to the visitor's computer, so Install and Agents show the folders the CLI will write ("planned"). Drawn from `shared/liveFlow.ts`, like the CLI's live view |
| Webhook authenticity | `crypto.subtle.verify` (constant-time HMAC-SHA256) over the raw body, with a 5 MB cap |
| Telemetry privacy | Only skill names, agent ids and the CLI version are sent. Sending is off in CI, with `DO_NOT_TRACK`, `PANHA_SKILLS_TELEMETRY=0`, `--no-telemetry`, and for custom repositories. Only installable registry skills are counted |

---

## 7. Testing

```bash
npm test                 # vitest: shared validators, skill files and publish plan, tar reader, GitHub reader, skills-repo check, CLI end to end
npm run typecheck        # nuxi typecheck (vue-tsc)
npm run skills:check     # validate packages/nhebpanha-skills and its index
npm --prefix packages/cli run typecheck
npm run build            # production build (Cloudflare preset)
```

The CLI's end-to-end tests (`packages/cli/test/cli.test.ts`) build real `.tar.gz` archives from `packages/nhebpanha-skills/` and mock `fetch`, so they need no network. They cover:

- install for several agents, re-install, local edits, foreign folders and `--force`
- symbolic-link destinations
- malicious archives (`..`, `.env`, `.exe`, links)
- updates, remove, and tampered lockfiles
- the offline index cache, telemetry rules, and the dashboard link
- `add --live`: the events a page receives (`cli.test.ts`), and the live server's token, Host, method and replay rules (`live.test.ts`)

Manual checks before a release:

1. `node packages/cli/bin/panha-skills.js add flutter-development --agent claude-code` in an empty folder. Then edit the installed `SKILL.md`, run `add` again, and confirm the CLI asks before replacing it.
2. Open `/admin`, then the Skills tab, then the GitHub registry card. The commit, token and webhook should show as set.
3. Click **Edit** on a GitHub skill, add a file in the **Files** tab, mention it in SKILL.md, raise the version and save. **Publish to GitHub** should list exactly that file as new, SKILL.md and CHANGELOG.md as changed, and nothing deleted.
4. Push a change to a skill. The webhook delivery shows `200` in GitHub, and the site shows the change.

---

## 8. Deployment

Nothing changes from the portfolio's deployment: Cloudflare builds and deploys on every push to `main`.

1. Run `npm run db:migrate` (once per new file in `migrations/`).
2. Add the variables from section 4.2 to the Worker.
3. Make sure `skill.nhebpanha.cyou` is in the `routes` of `wrangler.jsonc` (it is).
4. After deploying, open `https://skill.nhebpanha.cyou/api/registry` and check that `repository.commit` is set.

---

## 9. Publishing the CLI to npm

The package is `packages/cli`. Its build bundles `src/` and the shared validators into one dependency-free `dist/index.js`.

```bash
cd packages/cli
npm install
npm test                       # runs the root vitest suite for the CLI
npm version patch              # or minor / major; updates package.json
npm pack --dry-run             # check the tarball: bin/, dist/, README.md, LICENSE only
npm login
npm publish --access public    # prepublishOnly runs typecheck + build
```

- Check the name is free first: `npm view panha-skills` should return `404`.
- Test the packed CLI before publishing: `npm pack`, then `npx ./panha-skills-<version>.tgz --help` in another folder.
- For signed provenance, publish from a GitHub Actions workflow with `id-token: write` and `npm publish --provenance --access public`.
- After publishing, `npx panha-skills@latest --version` should print the new version. The website's install commands use `npx panha-skills`, so they pick up the latest version automatically.
