# Panha Docs

The docs site (doc.<domain>) shows the topics and pages you write in **/admin → Docs**. No docs
ship with the code: until a page is published in a published topic, the site shows an empty
"nothing published yet" page.

## Setting up

1. Run section 13 ("DOCS") of `supabase_schema.sql` in the Supabase SQL editor. It creates
   `doc_topics` and `doc_pages`; anyone can read published rows, only admins can write.
   Until the tables exist, **/admin → Docs** shows this SQL with a Copy button and a link to
   your project's SQL editor. The copy lives in `app/assets/sql/docs.sql`, and a test keeps it
   identical to section 13, so change both together.
2. Open **/admin → Docs** (on the docs site, `/admin` takes you there) and click **New topic**:
   title, slug, section (the sidebar group, e.g. "Frameworks"), icon, description, tags (up to 8),
   related docs (up to 6) and an optional cover image.
3. Add the topic's pages: Markdown with a live preview, and a toolbar that inserts steps, cards and
   callouts. **Import .md** fills the form from a file written as below. The first page of a topic
   is its overview, shown at `/<topic>` with the topic's large header. Arrows reorder sections,
   topics and pages.
4. Publish the topic and its pages. Drafts are only visible in /admin. Changes show on the site
   within 30 seconds (the server caches the docs briefly).

Slugs use lowercase letters, digits and single hyphens. Icons are an Iconify name with a colon
(`logos:flutter`, `mdi:github`, see icones.js.org) or a Material Symbols name without one
(`home`, `database`, see fonts.google.com/icons).

## A page

In /admin the title and summary are fields of their own. A `.md` file for **Import .md** carries
them as frontmatter:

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

Use `##` for sections (they are numbered and make the "On this page" list) and `###` inside
them. Raw HTML is shown as text, never run.

### Links between pages

Write them from the site root: `[Installation](/flutter/installation)`, or with a section:
`[the router](/flutter/navigation#go-router)`. Section ids are the heading in lowercase with
hyphens ("Run the app" -> `#run-the-app`). The editor warns about links to pages that don't exist.

### Code

Always name the language: ` ```dart `, ` ```ts `, ` ```php `, ` ```sql `, ` ```yaml `. Shell
blocks (` ```bash `, ` ```powershell `) are shown as a terminal: each command line gets a `$`
prompt (`>` for PowerShell), which the copy button leaves out. Don't type the prompt yourself, and
put comments on their own lines with `#`. Lines after one ending in `\` continue the command. To
show output, start the commands with `$ `: then only those lines get a prompt, and the rest reads
as output.

A topic with a page whose slug is `installation` and whose topic slug is `flutter`, `laravel` or
`nuxt` also gets a tab in the quickstart box on the docs home page.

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
