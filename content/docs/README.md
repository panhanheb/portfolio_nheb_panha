# Panha Docs content

The pages of the docs site (doc.<domain>) that ship with the code. The site shows them until
the database has published docs; **/admin → Docs** can import them, and from then on you edit
docs there. Both use the same format, described below.

```text
content/docs/
  docs.json              topics in sidebar order, each with its pages in reading order
  <topic>/<page>.md      one file per page, e.g. flutter/installation.md
```

## Adding a page or a topic

1. Write `content/docs/<topic>/<page>.md` (slug: lowercase letters, digits and single hyphens).
2. Add the page's slug to that topic's `pages` in `docs.json`, where it should appear. The first
   page of a topic is its overview, shown at `/<topic>` with the topic's large header.
3. For a new topic, add an entry to `topics` with `slug`, `title`, `section` (the sidebar group,
   e.g. "Frameworks"), `icon`, `description`, `tags` (up to 8), `related` (up to 6 topic slugs)
   and `pages`.
4. Run `npx vitest run tests/docs.test.ts`: it checks every file, every link between pages and
   every block below.

Icons are an Iconify name with a colon (`logos:flutter`, `mdi:github`, see icones.js.org) or a
Material Symbols name without one (`home`, `database`, see fonts.google.com/icons).

## A page file

```markdown
---
title: Installation
summary: One sentence shown under the title, in search results and in link previews.
---

Opening paragraph (no "# Title" line: the title comes from the frontmatter).

## A section

Text, lists, tables, `code`, **bold**, [links](https://flutter.dev) and images
(![alt](https://...), https only).
```

Use `##` for sections (they make the "On this page" list) and `###` inside them. Raw HTML is
shown as text, never run.

### Links between pages

Write them from the site root: `[Installation](/flutter/installation)`, or with a section:
`[the router](/flutter/navigation#go-router)`. Section ids are the heading in lowercase with
hyphens ("Run the app" -> `#run-the-app`).

### Code

Always name the language: ` ```dart `, ` ```ts `, ` ```php `, ` ```sql `, ` ```yaml `. Shell
blocks (` ```bash `, ` ```powershell `) are shown in a terminal frame; put comments on their own
lines with `#`.

### Steps

An ordered list between `:::steps` and `:::`, each item a bold title with its text on the next
line. A code block inside the steps sits beside them on wide screens.

````markdown
:::steps
1. **Install Flutter**
   Download the SDK and add its `bin` folder to your PATH.
2. **Create a project**
   Generate a new app with the Flutter CLI.

```bash
# Create a new Flutter project
flutter create my_app
cd my_app
```
:::
````

### Cards

Links to other pages as cards: `- :icon: [Title](/topic/page) Short description.` The icon is a
Material Symbols name between colons.

```markdown
:::cards
- :layers: [Widgets](/flutter/widgets) The building blocks of Flutter UI.
- :bolt: [State management](/flutter/state-management) Manage and share application state.
:::
```

### Callouts

```markdown
:::tip
Run `flutter doctor` after every SDK upgrade.
:::

:::warning Keep secrets out of the app
Anything shipped in the app can be read by its users.
:::
```

Kinds: `note`, `info`, `tip`, `warning`, `danger`. The text after the kind is an optional title.

## Editing in /admin

1. Run section 13 ("DOCS") of `supabase_schema.sql` in the Supabase SQL editor. It creates
   `doc_topics` and `doc_pages`; anyone can read published rows, only admins can write.
   Until the tables exist, **/admin → Docs** shows this SQL with a Copy button and a link to
   your project's SQL editor. The copy lives in `app/assets/sql/docs.sql`, and a test keeps it
   identical to section 13, so change both together.
2. Open **/admin → Docs** (on the docs site, `/admin` takes you there) and click
   **Import bundled docs**. It copies these files into the database and never overwrites a
   topic or page that already exists. With "Publish what's imported" on, the site switches to the
   database right away and looks the same.
3. From then on, add topics (title, section, icon, tags, related docs, cover image) and pages
   (Markdown with a live preview, the toolbar inserts steps, cards and callouts) there.
   Arrows reorder sections, topics and pages; the first page of a topic is its overview.

The site shows one source at a time: the database once it has a published page in a published
topic, these files otherwise. Changes show within 30 seconds (the server caches the docs briefly).
