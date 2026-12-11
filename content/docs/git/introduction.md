---
title: Introduction
summary: What Git and GitHub are, how to set them up on a new machine, and the few ideas that make every other Git command make sense.
---

Every project in these docs, whether a Flutter app, a Nuxt site or a Laravel API, lives in a Git repository on GitHub. This topic covers the commands you use every day, how branches and pull requests fit together, and how GitHub Actions checks every change before it reaches `main`.

## What is Git?

Git is a distributed version control system. It records your project as a series of snapshots called commits, and every clone holds the complete history, so you can commit offline, create a branch in an instant and go back to any earlier state of the code.

GitHub hosts Git repositories and adds what a team needs around them: pull requests and code review, issues, access control, and GitHub Actions for CI and deployment. Git is the tool on your machine; GitHub is where you share the repository (GitLab and Bitbucket do the same job).

## Getting started

:::steps
1. **Install Git**
   On Windows run `winget install --id Git.Git -e --source winget` or use the installer from [git-scm.com](https://git-scm.com/install/windows); on macOS run `xcode-select --install` or `brew install git`; on Debian or Ubuntu run `sudo apt install git`. Check it with `git --version`.
2. **Tell Git who you are**
   Set the name and email recorded in every commit, once per machine. Use an email that is on your GitHub account (or its noreply address) so your commits are linked to your profile.
3. **Create a repository and push it**
   Clone an existing repository, or start one with `git init`, make a first commit and push it to an empty repository you created on GitHub.

```bash
# Once per machine
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main

# A new project (or: git clone https://github.com/you/my-app.git)
mkdir my-app && cd my-app
git init
echo "# my-app" > README.md
git add README.md
git commit -m "Add README"

# Connect it to an empty GitHub repository and push
git remote add origin https://github.com/you/my-app.git
git push -u origin main
```
:::

:::tip Sign in to GitHub once
GitHub does not accept your account password for Git over HTTPS. Git for Windows ships Git Credential Manager, which opens a browser sign-in on your first push; on any system, `gh auth login` from the GitHub CLI can set up the same thing. SSH keys work too if you prefer them.
:::

## Core concepts

:::cards
- :account_tree: [Workflow](/git/workflow) Everyday commands, feature branches, rebasing, pull requests and undoing mistakes.
- :rocket_launch: [GitHub Actions](/git/github-actions) Run lint, tests and builds on every push and pull request.
:::

## Key ideas

### Working tree, staging area and commits

Git keeps your changes in three places, and most commands move changes from one to the next:

| Place | What it holds | Commands |
|---|---|---|
| Working tree | The files on disk, as you edit them | `git status`, `git diff`, `git restore` |
| Staging area | The changes you picked for the next commit | `git add`, `git diff --staged`, `git restore --staged` |
| Commits | Saved snapshots in the repository's history | `git commit`, `git log`, `git show` |

The staging area (also called the index) is what lets you commit part of your work: stage the bug fix now and leave the half-finished refactor for a later commit.

### Commits

A commit is a snapshot of the whole project plus an author, a date, a message and a pointer to its parent commit. Its id (a hash such as `3f9c2ab`) is computed from all of that, so a commit never changes: amending or rebasing creates new commits with new ids. Make each commit one logical change, with a message that explains why it was needed.

### Branches and HEAD

A branch is a movable name that points at a commit; each new commit on the branch moves the name forward. `HEAD` is the branch you have checked out right now. Branches cost almost nothing, so every change gets its own short-lived branch from `main` and comes back through a pull request.

### Remotes

A remote is another copy of the repository, usually on GitHub. The one you cloned from is called `origin`, and Git only talks to it when you ask:

```text
working tree --add--> staging area --commit--> local branch --push--> origin (GitHub)
                                                local branch <--fetch / pull-- origin
```

`git fetch` downloads new commits and updates `origin/main` (your local view of the remote branch) without touching your files. `git pull` fetches and then merges or rebases into your current branch. `git push` uploads your commits.

## Next steps

- [Workflow](/git/workflow): the daily loop of branches, commits, rebasing, pull requests and undoing mistakes.
- [GitHub Actions](/git/github-actions): run lint, tests and builds automatically on every pull request.
- [Setup & Tools](/setup/overview): the rest of a development machine, from the terminal to the SDKs.
- [VS Code](/setup/vs-code): stage, commit and resolve conflicts from the editor.
- [Security](/best-practices/security): keep secrets and keys out of your repositories.
