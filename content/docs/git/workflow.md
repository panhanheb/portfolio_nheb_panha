---
title: Workflow
summary: The everyday Git loop of small commits on feature branches, staying current with main, pull requests on GitHub and undoing mistakes safely.
---

This is the loop you repeat for every change: branch from `main`, commit in small steps, keep the branch current, open a pull request, merge it and delete the branch. The last sections cover undoing mistakes without losing work and keeping secrets out of the repository.

## Everyday commands

```bash
# What changed, and what is staged for the next commit?
git status
git diff
git diff --staged

# Stage hunk by hunk, then commit
git add -p
git commit -m "Validate email before sign-up"

# Recent history, one line per commit
git log --oneline --graph -15

# Change branch, or throw away unstaged edits to one file
git switch main
git restore lib/main.dart
```

`git add -p` shows each change and asks whether to stage it (`y`, `n`, or `s` to split it smaller). It keeps commits focused and is your last chance to spot a stray `print` or a debug flag. Prefer `git switch` and `git restore` to the older `git checkout`, which does both jobs and is easier to misuse.

## Work on a branch

Keep `main` releasable at all times and make every change on a short-lived branch named after what it does, such as `feat/otp-login`, `fix/cart-total` or `docs/readme`.

```bash
# Start from an up-to-date main
git switch main
git pull
git switch -c feat/otp-login

# Edit, git add -p, git commit as often as you like, then publish the branch
git push -u origin feat/otp-login

# After the pull request is merged
git switch main
git pull
git branch -d feat/otp-login
git fetch --prune
```

`git fetch --prune` drops your local references to branches that were deleted on GitHub; run `git config --global fetch.prune true` to do it on every fetch.

## Stay up to date with main

While you work, `main` moves on. `git fetch` downloads the new commits without touching your files; then you bring them into your branch by merging or rebasing:

| | `git merge origin/main` | `git rebase origin/main` |
|---|---|---|
| History | Keeps both lines and adds a merge commit | Replays your commits on top of `main` in one straight line |
| Your commits | Unchanged | Rewritten with new ids |
| Use it for | Shared branches | Your own feature branch, before and during review |

```bash
git fetch origin
git rebase origin/main

# Make a plain "git pull" rebase instead of creating merge commits
git config --global pull.rebase true
```

:::warning Force-push only your own branch, and with a lease
A rebased branch no longer matches what you pushed, so a normal push is rejected. Use `git push --force-with-lease --force-if-includes`: unlike `--force`, it refuses to overwrite commits on GitHub that you have not seen. Never force-push `main` or a branch someone else is working on.
:::

### Resolve conflicts

When both sides changed the same lines, Git stops and marks the file:

```text
<<<<<<< HEAD
final total = items.fold(0, (sum, i) => sum + i.price * i.qty);
=======
final total = calculateTotal(items);
>>>>>>> 4e1d2c9 (Use calculateTotal helper)
```

Edit the file to the code you want, delete the three marker lines, then stage it and continue. During a rebase the sides are the opposite of what you might expect: `HEAD` is `main`, and the lower half is your own commit.

```bash
# Which files still conflict?
git status
# After fixing a file
git add lib/cart.dart
git rebase --continue
# Or stop and go back to where you started
git rebase --abort
```

For a merge, the same steps end with `git merge --continue` or `git merge --abort`. Run the tests before you push: a merge without conflicts can still be wrong.

## Write good commit messages

- **Subject**: imperative mood, as if completing "This commit will...": `Add OTP login`, not `added otp login` or `fixes`. Keep it near 50 characters, with no period.
- **Body**: after a blank line, explain why the change was needed and anything surprising about it, wrapped at about 72 characters. The diff already shows what changed.
- **Scope**: one logical change per commit, so it can be reviewed, reverted or cherry-picked on its own. If the project uses Conventional Commits, prefix the subject (`feat:`, `fix:`, `chore:`).

```text
Retry Supabase sign-in once on a network timeout

Users on slow mobile networks saw "Sign-in failed" although the request
succeeded a moment later. Retry once after two seconds before showing
the error; other errors still show right away.

Closes #142
```

Run `git commit` without `-m` to write the body in your editor. A `Closes #142` line in a commit or pull request closes that issue when the change reaches the default branch.

## Pull requests and reviews

:::steps
1. **Open the pull request**
   Push the branch and open a pull request against `main`. Say what changed and why, how to test it, and add screenshots for UI changes. Open it as a draft when you want early feedback.
2. **Let CI run**
   [GitHub Actions](/git/github-actions) runs lint, tests and the build. Fix failures before you ask for a review.
3. **Review and update**
   Reviewers comment on lines and approve or request changes. Answer each comment, push fixes as new commits and resolve the conversations.
4. **Merge and clean up**
   Squash-merging gives `main` one commit per pull request. Delete the branch afterwards.

```bash
# Open a pull request; title and body come from your commits
gh pr create --fill
# Check out a teammate's pull request to test it locally
gh pr checkout 42
# Squash-merge once checks pass, and delete the branch
gh pr merge 42 --squash --delete-branch
```
:::

Keep pull requests small, a few hundred changed lines at most, and read your own diff on GitHub before you request a review: you will catch many comments yourself.

## Undo safely

| Situation | Command |
|---|---|
| Throw away unstaged edits to a file | `git restore <file>` |
| Unstage a file but keep the edits | `git restore --staged <file>` |
| Fix the last commit, not pushed yet | `git commit --amend` |
| Undo the last commit, keep its changes staged | `git reset --soft HEAD~1` |
| Undo a commit that is already on GitHub | `git revert <commit>` |
| Find a commit after a bad reset or rebase | `git reflog` |

`git revert` adds a new commit that reverses an old one, so it is the safe choice on `main` and on any branch other people have pulled. Commands that rewrite history (`--amend`, `reset`, `rebase`) are fine on commits only you have.

The reflog records every position `HEAD` has been at, and Git keeps those entries for weeks, so committed work is almost never lost:

```bash
git reflog
# a1b2c3d HEAD@{0}: reset: moving to HEAD~3
# 9f8e7d6 HEAD@{1}: commit: Add payment screen
git switch -c rescue HEAD@{1}
```

:::warning Some changes cannot be recovered
`git restore`, `git reset --hard` and `git clean -fd` delete uncommitted changes, which the reflog never saw. Commit or `git stash` first if you are not sure.
:::

## Ignore files and keep secrets out

A `.gitignore` at the root lists what Git should never track: dependencies, build output, local settings and secrets. Start from [GitHub's templates](https://github.com/github/gitignore) for Node, Flutter or Laravel and add your own lines.

```text
# Dependencies and build output
node_modules/
.nuxt/
.output/
build/
.dart_tool/
vendor/

# Local environment and signing keys
.env
.env.*
!.env.example
*.jks
key.properties
```

Commit a `.env.example` with every variable name and a safe placeholder, so a new clone knows what to fill in. A file that is already tracked stays tracked; remove it from Git but not from disk with `git rm --cached .env`, then commit.

:::danger If you commit a secret, rotate it first
Treat a pushed key, password or token as leaked: bots scan public repositories within minutes, and deleting the file in a new commit leaves it in the history. First revoke it in the provider's dashboard (Supabase, Firebase, Stripe, your server) and issue a new one. Only then clean up: stop tracking the file and, if you must, [remove it from the history](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) with `git filter-repo`. GitHub's secret scanning and push protection catch many token formats before they land; see [Security](/best-practices/security).
:::
