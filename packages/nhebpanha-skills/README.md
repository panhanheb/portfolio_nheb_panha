# Nheb Panha Skills

[Agent Skills](https://agentskills.io) for AI coding agents: Claude Code, OpenAI Codex, Cursor, OpenCode, GitHub Copilot and Gemini CLI. Each skill is a folder with a `SKILL.md` that teaches your agent how to do one kind of work well, written from real production projects.

Browse them at **[skill.nhebpanha.cyou](https://skill.nhebpanha.cyou)**.

## Install

```bash
npx panha-skills add flutter-development
```

The CLI finds the agents you use and puts the skill in each one's skills folder (`.claude/skills`, `.agents/skills`, `.cursor/skills`, ...). It asks before replacing anything you changed. Useful options:

```bash
npx panha-skills search nuxt                     # find skills
npx panha-skills add nuxt-development --global   # for every project
npx panha-skills add image-processing --agent claude-code,cursor
npx panha-skills update                          # update installed skills
npx panha-skills remove flutter-development
```

The open `skills` CLI works too. Name your agent with `-a` (add `-g` for every project): without it, `skills` installs for the agents you picked last time, and Claude Code only reads `.claude/skills`:

```bash
npx skills add panhanheb/myskill --skill flutter-development -a claude-code
```

Or copy a folder from `skills/` into your agent's skills folder yourself.

## Skills

| Skill | Version | Category | What it's for |
| --- | --- | --- | --- |
| [flutter-development](skills/flutter-development/SKILL.md) | 1.2.0 | Mobile Development | Production Flutter apps: feature-first structure, BLoC/Cubit, repositories, Supabase, testing |
| [nuxt-development](skills/nuxt-development/SKILL.md) | 1.1.0 | Web Development | Nuxt 4 apps with Vue 3, TypeScript, Tailwind CSS and Nitro server routes |
| [cpp-ai-development](skills/cpp-ai-development/SKILL.md) | 1.0.0 | AI & Machine Learning | Fast, memory-safe C++20 for AI inference and data pipelines: CMake, ONNX Runtime, profiling |
| [image-processing](skills/image-processing/SKILL.md) | 1.0.0 | Media | Safe, reproducible image work: resizing, WebP/AVIF, metadata stripping, batch pipelines |
| [portfolio-development](skills/portfolio-development/SKILL.md) | 1.0.0 | Web Development | Developer portfolio sites that get read: positioning, case studies, performance, SEO |

`registry/skills.json` lists every skill with its version, files and SHA-256 hashes. CI rebuilds it on every push to `main`; the website and the CLI read it.

## Layout

```text
skills/
  <name>/
    SKILL.md          frontmatter (name, description, metadata) + instructions
    CHANGELOG.md      "## [x.y.z] - YYYY-MM-DD" sections, newest first
    references/       optional: detail the agent loads when needed
    scripts/          optional: helpers (never run by the CLI; review before use)
    assets/           optional: templates, images
registry/
  skills.json         generated index (do not edit by hand)
  schema.json         JSON Schema of the index
scripts/
  build-registry.mjs  validates every skill and writes the index
```

## Contributing a skill

1. Create `skills/<name>/SKILL.md`. The `name` must match the folder: lowercase letters, digits and single hyphens, up to 64 characters.

   ```markdown
   ---
   name: my-skill
   description: What it does and when to use it, in one or two sentences (agents choose skills by this).
   license: MIT
   metadata:
     version: "1.0.0"
     author: Your Name
     category: Web Development
     tags: nuxt, vue, testing
   ---

   # My Skill

   ## When to use
   ...
   ```

2. Add a `CHANGELOG.md` with a `## [1.0.0] - YYYY-MM-DD` section.
3. Run the checks (Node.js 18+, no install needed):

   ```bash
   npm run build    # validate and regenerate registry/skills.json
   npm run check    # what CI runs: validate, and fail if the index is out of date
   ```

4. Open a pull request.

Rules the check enforces:

- valid YAML frontmatter
- `description` of 1024 characters or less
- `metadata.version` in semver form
- a non-empty body
- safe file names (no hidden files, links or unknown file types)
- at most 2 MB per file and 10 MB per skill

Keep `SKILL.md` under 500 lines and move long material into `references/`.

To release a new version, raise `metadata.version` and add a changelog section. Installed copies update with `npx panha-skills update`.

## Safety

Skills are instructions your agent follows, so read one before you install it, as you would any code. `panha-skills` copies files and never runs them. It refuses unsafe paths and file types, and it never overwrites a skill you edited without asking. Report a problem by [opening an issue](https://github.com/panhanheb/nhebpanha-skills/issues).

## License

[MIT](LICENSE) © 2026 Nheb Panha
