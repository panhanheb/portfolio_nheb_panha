---
title: Setup & Tools
summary: Install the toolchain used across these docs on Windows, macOS or Linux, verify every tool and keep secrets out of Git.
---

This page takes a fresh machine to a working setup for every stack in these docs. You install the
tools in an order that avoids surprises, check that each one runs, and set up environment variables
so that keys and passwords never end up in a repository. Install only what your projects need: the
table below says which tool belongs to which stack.

## The toolchain

| Tool | Used for | You need it for |
| --- | --- | --- |
| Git | Version control, cloning projects | Every project |
| VS Code | Editing, debugging, running tasks | Every project |
| Node.js (LTS) and npm | Nuxt, Tailwind CSS, build tools and CLIs | Web projects |
| Flutter SDK (includes Dart) | Building and running Flutter apps | Mobile, web and desktop apps |
| Android Studio | Android SDK, emulators, build tools | Android builds |
| Xcode (macOS only) | iOS and macOS SDKs, simulators, signing | iOS builds |
| PHP and Composer | Running Laravel and its packages | Laravel projects |
| Docker Desktop | Local databases and services in containers | Running services locally |

Use the LTS line of Node.js rather than the newest release: frameworks and hosting platforms
support LTS versions first.

## Install in this order

:::steps
1. **Git and VS Code**
   Everything else is cloned, edited and run from them. Configure Git with your name and email right after installing.
2. **Node.js LTS**
   The installer includes npm. Open a new terminal afterwards so the updated `PATH` is picked up.
3. **Flutter SDK**
   Install the Flutter extension in VS Code, open the Command Palette and run **Flutter: New Project**. When no SDK is found, choose **Download SDK**, pick a folder, then **Add SDK to PATH**. Details are on [Flutter installation](/flutter/installation).
4. **Android Studio and Xcode**
   Android Studio installs the Android SDK and an emulator. On macOS, install Xcode from the Mac App Store for iOS builds. Then run `flutter doctor` and fix what it reports.
5. **PHP and Composer**
   Needed for Laravel only. Use the installer from the [Laravel installation](/laravel/installation) page or Laravel Herd, which set up both.
6. **Docker Desktop**
   Install it last: it is the largest download. On Windows it normally runs on WSL 2; if the installer asks for it, run `wsl --install` in an administrator terminal and restart.

```powershell
# Windows: install with winget, one package at a time
winget install --id Git.Git -e
winget install --id Microsoft.VisualStudioCode -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Google.AndroidStudio -e
winget install --id Docker.DockerDesktop -e
# Then tell Git who you are
git config --global user.name "<your-name>"
git config --global user.email "<you@example.com>"
```
:::

:::note
Docker Desktop is free for personal use, education and small businesses. If you use it at a larger
company, check Docker's licensing terms first.
:::

## macOS and Linux

On macOS, install [Homebrew](https://brew.sh) first, then the tools in the same order:

```bash
# macOS: command line tools and apps
brew install git node php composer
brew install --cask visual-studio-code android-studio docker-desktop
# After installing Xcode from the Mac App Store, point the tools at it and finish its setup
sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
sudo xcodebuild -runFirstLaunch
```

Homebrew's `node` formula follows the newest Node.js release, which is not always an LTS line. If a
project pins a Node.js version, use a version manager such as fnm (`brew install fnm`, then
`fnm install --lts`).

On Linux, install Git with your distribution's package manager, for example `sudo apt install git` on
Debian and Ubuntu. Distribution packages of Node.js are often behind the LTS line, so use fnm or the
options listed on nodejs.org. Install Flutter with the VS Code extension as on the other systems,
and follow docs.docker.com for Docker Engine or Docker Desktop.

## Verify the installation

Open a new terminal: `PATH` changes only reach terminals started after the install. Then check that
every tool you installed prints a version instead of an error:

```bash
# Each command should print a version
git --version
code --version
node --version
npm --version
flutter --version
dart --version
php --version
composer --version
docker --version
```

Then let Flutter check its own toolchain, including the Android SDK, Xcode and connected devices:

```bash
# Detailed report of the Flutter toolchain
flutter doctor -v
# Accept the Android SDK licenses if flutter doctor asks you to
flutter doctor --android-licenses
```

:::tip
If a command is not recognized right after installing, close every terminal, including the one
inside VS Code, and open a new one before you change anything else.
:::

## Environment variables and .env files

Anything that changes between machines or environments lives in environment variables, never in
code: API base URLs, keys, database passwords. Each project follows the same discipline:

- A `.env.example` file is committed. It lists every variable the project reads, with placeholder
  values and a comment for each one.
- Your real values go in `.env`, which Git ignores. Create it by copying the example.
- Values that reach a browser or a mobile app are public, whatever their name says. Secrets such as
  service keys and database passwords stay on servers.
- Production values are set in the hosting platform or the CI secrets store, never in a file in the
  repository.

```env
# .env.example: copy to .env and fill in. Never commit .env.
NUXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NUXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-key>
NUXT_SUPABASE_SERVICE_ROLE_KEY=<server-only-secret>
```

```text
# .gitignore
.env
.env.*
!.env.example
```

```bash
# Create your local .env from the example (macOS, Linux, Git Bash)
cp .env.example .env
```

:::warning
If you commit a secret by accident, deleting the file in the next commit does not remove it from
history or from other clones. Rotate the secret first, as described in [Security](/best-practices/security).
:::

## Pages in this topic

:::cards
- :code: [VS Code](/setup/vs-code) Extensions, workspace settings, format on save and shortcuts for every stack.
- :phone_android: [Flutter installation](/flutter/installation) Install the SDK, set up devices and run your first app.
- :web: [Nuxt installation](/nuxt/installation) Create a Nuxt app and run the development server.
- :dns: [Laravel installation](/laravel/installation) Install PHP, Composer and a new Laravel app.
:::

## Next steps

- Configure your editor with [VS Code](/setup/vs-code).
- Learn how projects are laid out in [Project Structure](/project-structure/overview).
- Set up your daily Git routine with [Git & GitHub](/git/introduction).
