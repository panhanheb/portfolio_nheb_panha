# panha-skills

Install [Agent Skills](https://agentskills.io) from the [Nheb Panha Skills registry](https://skill.nhebpanha.cyou) into your AI coding agents: Claude Code, OpenAI Codex, Cursor, OpenCode, GitHub Copilot and Gemini CLI.

```bash
npx panha-skills add flutter-development
```

- **One command for every agent.** It detects the agents you use and writes the skill where each one looks for it.
- **Safe by default.** Files are copied, never run. Unsafe paths, links and file types are refused. A skill you edited is never replaced without asking.
- **Reproducible.** `panha-skills.lock.json` records versions and file hashes. Commit it, and your team gets the same skills.
- **No dependencies, no token.** Skills come straight from the public GitHub repository.

Requires Node.js 18.17 or newer, on macOS, Linux or Windows. If Windows PowerShell says running scripts is disabled, type `npx.cmd` instead of `npx`.

## Commands

| Command | What it does |
| --- | --- |
| `search <words>` | Find skills by name, tag, category or description |
| `list` | Every skill in the registry, by category, marking what you have installed |
| `list --installed` | Skills in this project and your home folder: version, agents, local changes, available updates |
| `info <skill>` | Description, files, install commands and recent changelog |
| `add <skill...>` | Install skills (also `add owner/repo --skill <name>`, like `npx skills`) |
| `update [skill...]` | Update installed skills to the latest version |
| `remove <skill...>` | Delete installed skills |
| `agents` | Supported agents, their folders on this machine, and which are detected |
| `dashboard` | A link that shows your installed skills on the website |

```bash
npx panha-skills search nuxt dark mode
npx panha-skills add nuxt-development image-processing --agent claude-code,cursor --yes
npx panha-skills add cpp-ai-development --global
npx panha-skills add flutter-development --live
npx panha-skills update
npx panha-skills remove flutter-development
```

## Options

| Option | |
| --- | --- |
| `-a, --agent <ids>` | `claude-code`, `codex`, `cursor`, `opencode`, `github-copilot`, `gemini-cli`, `universal` (`.agents/skills`), or `all` |
| `-g, --global` | Your home folder (every project) instead of the current project |
| `-y, --yes` | Don't ask; use detected agents and defaults. Still never overwrites edited skills |
| `-f, --force` | Replace or delete skill folders even when they have local changes |
| `-s, --skill <name>` | A skill to add (same as naming it) |
| `--repo <owner/name>` | Another skills repository with the same layout (default `panhanheb/myskill`) |
| `--ref <branch\|tag>` | Branch, tag or commit (default `main`) |
| `--live` | With `add`: watch the install step by step in your browser (served from your computer only) |
| `--installed` | With `list`: show installed skills |
| `--json` | Machine-readable output |
| `--no-telemetry` | Don't send the anonymous install count |

In a terminal, `add` asks where to install and for which agents. With `--yes`, or in CI, it uses the agents it detects. If it detects none, it asks you to pass `--agent`.

## Live view

```bash
npx panha-skills add nuxt-development --live
```

Opens a page that draws the install as it runs, in four columns: **Source** (your choices, the registry index, the GitHub archive), **Check** (each `SKILL.md`, its files and scripts), **Install** (each folder written, or kept as it is) and **Agents** (which skills each agent's folder now has, and the lockfile). A box turns pink when the CLI is waiting for your answer in the terminal, and red with the reason when something fails.

The page is served by the CLI itself on `127.0.0.1`, behind a random link, and stops when the command ends. It can only watch the install, not change it, and nothing on it leaves your computer. Set `BROWSER=none` to print the link instead of opening it.

## Where skills go

| Agent | Project | Global |
| --- | --- | --- |
| Claude Code | `.claude/skills/<name>` | `~/.claude/skills/<name>` |
| OpenAI Codex | `.agents/skills/<name>` | `~/.agents/skills/<name>` |
| Cursor | `.cursor/skills/<name>` | `~/.cursor/skills/<name>` |
| OpenCode | `.opencode/skills/<name>` | `~/.config/opencode/skills/<name>` |
| GitHub Copilot | `.github/skills/<name>` | `~/.copilot/skills/<name>` |
| Gemini CLI | `.gemini/skills/<name>` | `~/.gemini/skills/<name>` |

`CLAUDE_CONFIG_DIR`, `XDG_CONFIG_HOME` and `COPILOT_HOME` are respected for global installs.

## Safety

- Every file in the download is checked before anything is written: no `..`, absolute paths, symbolic links, hidden files or unknown file types, and size limits per file and per skill.
- Each `SKILL.md` is validated against the Agent Skills format.
- A skill folder is written to a temporary folder first and swapped in with one rename, so an interrupted install leaves nothing half-written.
- An existing folder is replaced only if it is an unchanged earlier install. Otherwise the CLI asks first, or needs `--force`.
- Folders that are symbolic links are never written through or deleted. `remove` only deletes real folders containing a `SKILL.md`, in the agent's own skills folder.
- Files in `scripts/` are installed as plain files and flagged. Review them before letting an agent run them.

## Install counts

After a successful `add` from the official registry, the CLI sends one anonymous request with the skill names, agent ids and CLI version, for the install counts on the website. No paths, user names or machine ids are sent. It is off with `--no-telemetry`, `DO_NOT_TRACK=1`, `PANHA_SKILLS_TELEMETRY=0`, in CI, and for `--repo`.

## Environment

| Variable | |
| --- | --- |
| `PANHA_SKILLS_REPO`, `PANHA_SKILLS_REF` | Defaults for `--repo` and `--ref` |
| `PANHA_SKILLS_TELEMETRY=0` | Turn off install counts |
| `NO_COLOR=1` | Plain output |
| `PANHA_SKILLS_DEBUG=1` | Stack traces for unexpected errors |

Exit codes: `0` success, `1` failure, `2` wrong usage, `130` cancelled.

## Development

```bash
npm install
npm run typecheck
npm run build        # bundles src/ and ../../shared into dist/index.js
npm test             # runs the vitest suite from the repository root
node bin/panha-skills.js --help
```

## License

MIT © 2026 Nheb Panha
