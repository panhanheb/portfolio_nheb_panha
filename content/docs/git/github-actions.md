---
title: GitHub Actions
summary: Run lint, tests and builds on every push and pull request with GitHub Actions, with ready-made workflows for Nuxt and Flutter projects.
---

GitHub Actions runs your checks on GitHub's machines whenever something happens in the repository, most often a push or a pull request. With a workflow in place, every pull request shows whether it lints, passes its tests and builds before anyone reviews it, and `main` can be protected so nothing merges until it does.

## Workflow files

A workflow is a YAML file in `.github/workflows/`, for example `.github/workflows/ci.yml`. It names the events that start it, then one or more jobs. Each job runs on a fresh virtual machine (`runs-on: ubuntu-latest`) as a list of steps: `uses:` runs an action, a reusable step published on GitHub, and `run:` runs shell commands. Jobs run in parallel unless one `needs:` another, and they share no files.

```yaml
on:
  # Every push to main, which includes every merged pull request
  push:
    branches: [main]
  # Every pull request: opened, new commits pushed, reopened
  pull_request:
  # A "Run workflow" button in the Actions tab
  workflow_dispatch:
```

`push` and `pull_request` also take `branches` and `paths` filters, for example to run a workflow only when files under `app/` change. `workflow_dispatch` only shows its button once the file is on the default branch.

Pin each action to the major version its README recommends, such as `actions/checkout@v7`, so you get fixes without surprise breaking changes; for third-party actions, a full commit SHA is safer still. Dependabot can open pull requests when new versions come out:

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

## CI for a Nuxt project

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build
```

- `actions/checkout` fetches only the latest commit. Add `fetch-depth: 0` under `with:` if a step needs the full history.
- `cache: npm` makes `setup-node` cache npm's download folder, keyed on `package-lock.json`. Since v6 it also does this by itself when `package.json` has a `packageManager` field naming npm.
- `npm ci` installs exactly what the lockfile says and fails if the lockfile is out of step with `package.json`, which is what you want in CI.
- `concurrency` cancels the previous run on the same branch when you push again, so you never wait for stale results.
- `lint`, `test` and `build` are the project's own scripts, such as `"lint": "eslint ."` and `"test": "vitest run"`.

## CI for a Flutter app

```yaml
name: Flutter CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7
      - uses: subosito/flutter-action@v2
        with:
          channel: stable
          cache: true
      - run: flutter pub get
      - run: dart format --output=none --set-exit-if-changed .
      - run: flutter analyze
      - run: flutter test
```

`cache: true` keeps the Flutter SDK and the pub packages between runs. To build with exactly the version you use locally, add `flutter-version`, or use `flutter-version-file: pubspec.yaml` when the `flutter` entry under `environment` in `pubspec.yaml` is an exact version. The format step fails the job if any file is not formatted, so run `dart format .` before you commit.

## Secrets and permissions

Store API keys and deploy tokens as encrypted secrets, under **Settings > Secrets and variables > Actions** or with `gh secret set DEPLOY_TOKEN`. A workflow reads them as `${{ secrets.DEPLOY_TOKEN }}`. GitHub masks them in logs, and workflows started by pull requests from forks do not receive them.

Every job also gets a `GITHUB_TOKEN` for the GitHub API. Give it the least it needs: `contents: read` at the top of the file, and write scopes only on the job that needs them. Keep production secrets on an environment, which can require an approval before the job runs. Added to the Nuxt workflow above, a deploy job looks like this:

```yaml
jobs:
  deploy:
    needs: check
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
      - name: Deploy
        run: ./scripts/deploy.sh
        env:
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
```

:::warning Keep untrusted text out of run scripts
Pass secrets and event data to scripts through `env:`, as above, instead of writing `${{ ... }}` inside `run:`. A pull request title or branch name pasted straight into a script can inject shell commands. Never `echo` a secret either: masking is a safety net, not a guarantee.
:::

## Caching and matrix builds

The setup actions cache dependencies for you. For anything else, such as the browsers Playwright downloads, use `actions/cache` with a key that changes when the content should:

```yaml
- uses: actions/cache@v6
  with:
    path: ~/.cache/ms-playwright
    key: playwright-${{ runner.os }}-${{ hashFiles('package-lock.json') }}
```

A matrix runs the same job for every combination of values, which is how a library proves it works on several Node versions or operating systems:

```yaml
jobs:
  test:
    runs-on: ${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [22, 24, 26]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: ${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test
```

This starts six jobs. `fail-fast: false` lets the others finish when one fails, so you see every broken combination at once. On private repositories, Windows and macOS runners use up your included minutes faster than Linux, so keep them for code that really differs per platform.

## Require checks before merging

A workflow only reports; repository rules make its result count. Open **Settings > Rules > Rulesets**, create a branch ruleset that targets `main` and turn on:

- **Require a pull request before merging**, with at least one approval if you work with others.
- **Require status checks to pass before merging**, adding your jobs by name (`check` in the workflows above). A check can be picked once it has run in the repository.
- **Block force pushes**, so the history of `main` cannot be rewritten.

The older branch protection rules under **Settings > Branches** offer the same options.

:::note Path filters and required checks
If a required workflow is skipped because of a `paths` or `branches` filter, its check stays pending and the pull request cannot be merged. Run required workflows on every pull request, and skip work inside the job if you need to.
:::

Follow runs from the terminal with the GitHub CLI:

```bash
# Recent runs, then follow one live
gh run list --limit 5
gh run watch
# Only the log of the steps that failed
gh run view --log-failed
# Start a workflow that has workflow_dispatch
gh workflow run ci.yml
```

To build and push a Docker image from a workflow, start with a good [Dockerfile](/docker/dockerfile).
