---
title: Conventions
summary: How commands, placeholders, code examples, callouts, versions and page names are written across Panha Docs.
---

Every page in these docs follows the same conventions, so once you know them you can copy a command
or skim a page without second-guessing it. This page explains what each convention means for you as
a reader, and how to report something that is wrong.

## Commands

Shell commands are shown in a terminal frame. The language of the block tells you where it runs:

- **`bash`** runs in a POSIX shell: Terminal on macOS, a Linux shell, WSL, or Git Bash on Windows.
- **`powershell`** runs in PowerShell on Windows.

Most commands, such as `git`, `npm`, `flutter` and `php artisan`, are the same in every shell and
are shown once, as `bash`. When a command differs between shells, both versions are shown:

```bash
# Set a variable for the current terminal session (macOS, Linux, Git Bash)
export APP_ENV=local
```

```powershell
# Set a variable for the current terminal session (PowerShell)
$env:APP_ENV = "local"
```

A few rules hold for every command block:

- Comments start with `#` and sit on their own line, above the command they describe. You can copy
  the whole block: the shell ignores the comments.
- There are no prompt characters such as `$` or `PS C:\>`. Every line is either a comment or a
  command you can run.
- Commands run from the root of the project unless the page says otherwise.
- Output is not mixed into command blocks. When the output matters, it is shown in a separate
  `text` block.

Placeholders are written in angle brackets, in lowercase with hyphens, such as `<your-project>` or
`<feature>`. Replace the whole placeholder, brackets included:

```bash
# Create a Flutter app (replace <your-project> with its name, e.g. delivery_app)
flutter create <your-project>
cd <your-project>
```

If you leave a placeholder in a shell command, it fails in a confusing way, because the shell reads
`<` as input redirection.

## Code examples

- Every code block names its language: `dart`, `ts`, `vue`, `php`, `sql`, `yaml`, `jsonc`. Folder
  trees and output use `text`.
- When the location of a file matters, its path is the first line, as a comment.
- Examples are trimmed to what the page is about. Obvious imports are left out, and `...` marks code
  that was removed on purpose.
- Examples follow the formatter of their language: `dart format` for Dart, the project's Prettier or
  ESLint setup for TypeScript and Vue, and Laravel Pint for PHP.
- Names follow each language's style: `UpperCamelCase` types and `snake_case.dart` files in Dart,
  `PascalCase` components and `useSomething` composables in Vue, `PascalCase` classes and `camelCase`
  methods in PHP, `snake_case` tables and columns in SQL.

```ts
// server/api/projects/index.get.ts
export default defineEventHandler(async (event) => {
  const { page } = getQuery(event)
  ...
})
```

## Callouts

Callouts mark text that needs more attention than a paragraph. Each kind has one meaning, so you
can tell from the color and icon whether it is safe to skip:

| Callout | Meaning |
| --- | --- |
| Note or Info | Background or context. Useful, but safe to skip. |
| Tip | A shortcut or a better way to do something. |
| Warning | Something that can break a build, lose work or cost you time. |
| Danger | A security risk or data loss that is hard to undo. |

A callout can have a title that says at a glance what it is about. These are real examples of each
kind:

:::note
`flutter doctor` checks the toolchain on your machine, not your project. A project can still fail to
build while `flutter doctor` is clean, for example because of a dependency conflict in `pubspec.yaml`.
:::

:::tip
Press Ctrl K (⌘ K on macOS) on any page to search the docs without leaving the keyboard.
:::

:::warning Uncommitted work is lost
`git reset --hard` discards every uncommitted change in tracked files. Run `git status` first, and
commit or stash anything you want to keep.
:::

:::danger Never commit secrets
A secret that reached a Git remote is leaked, even if you delete the commit a minute later. Rotate
the key first, then clean up the history. See [Security](/best-practices/security).
:::

## Versions

Pages are written for the current stable versions of each tool as of late 2026: the stable Flutter
channel, the active LTS release of Node.js, Nuxt 4, and the current releases of Laravel, Supabase
and Docker Desktop. Exact version numbers appear only where they matter, such as a minimum version
or a breaking change.

Tools change faster than documentation. When a command fails or an option has moved, check the
official documentation of the tool first, then compare it with what you have installed:

```bash
# Print the versions you are running before you report a problem
flutter --version
node --version
php --version
docker --version
```

## Names and files

- Every page has an address of the form `/<topic>/<page>`, such as `/flutter/installation`. Slugs use
  lowercase letters, digits and single hyphens.
- The first page of a topic is its overview. It is also shown at the topic's own address, such as
  `/flutter`.
- Section headings become anchors: the heading in lowercase with hyphens. For example, the
  [Callouts](/introduction/conventions#callouts) section of this page is at
  `/introduction/conventions#callouts`.
- In the site's repository, each page is a Markdown file at `content/docs/<topic>/<page>.md`, and the
  order of topics and pages is set in `content/docs/docs.json`.
- Titles are short and in sentence case. The summary under each title is one sentence.

## Suggesting a fix

If a command fails, a link is broken or a page is out of date, send a short report with enough
detail to reproduce it:

```text
Page:     /setup/overview, section "Verify the installation"
Problem:  flutter --version is not recognized after installing on Windows
Expected: the Flutter and Dart versions
Setup:    Windows 11, PowerShell, Flutter installed with the VS Code extension
```

Send it through the contact form on Panha's portfolio site. If you work on the site's repository,
edit the Markdown file directly and run the docs tests before you open a pull request: they check
every page, every link between pages and every block.

```bash
# Check all docs pages, links and blocks
npx vitest run tests/docs.test.ts
```
