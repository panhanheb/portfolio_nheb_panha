---
title: Welcome
summary: What Panha Docs covers, how its sections, topics and pages fit together, and the quickest ways to find an answer.
---

Panha Docs is the personal developer documentation of Nheb Panha, a Flutter and full-stack developer
in Phnom Penh, Cambodia. It collects practical notes for the stack used across his projects: Flutter
and Dart for apps, Nuxt and Laravel for the web, C++ for lower-level work, SQL, PostgreSQL and
Supabase for data, and Git and Docker to ship it all. Every page is written to be used while you
work: a short explanation, commands you can copy, and the reason behind each choice.

## What these docs are

- **Practical.** A page starts from a task, such as installing Flutter or protecting a table, and
  ends when the task is done. Background is kept to what you need to make a decision.
- **Opinionated.** Each page describes one way of working that holds up in real projects, not every
  option a tool offers. When a page recommends something, it says why, so you can judge whether the
  reason applies to your project.
- **Connected.** The same conventions for folders, naming, errors and secrets apply in Flutter, Nuxt
  and Laravel, and pages link to each other where the stacks meet.

The official documentation of each tool is still the reference for every flag and API. These pages
link to it where it helps and focus on how the pieces fit together.

## How the docs are organized

Content is grouped in three levels:

| Level | What it is | Example |
| --- | --- | --- |
| Section | A group of topics in the sidebar | Frameworks |
| Topic | One tool or subject, opened by its overview page | Flutter |
| Page | One concept or task inside a topic | Installation |

The sidebar has five sections:

- **Getting Started**: this introduction, machine setup, project structure and best practices.
- **Frameworks**: Flutter, Laravel and Nuxt.
- **Languages**: Dart and C++.
- **Database**: SQL, PostgreSQL and Supabase.
- **DevOps & Tools**: Git & GitHub and Docker.

The first page of every topic is its overview. It explains what the topic covers and links to the
rest of its pages, so it is the place to start when a subject is new to you. The pages of a topic
are listed in reading order, but each one stands on its own.

## Finding what you need

- **Search.** Use the search box at the top of the site, or press Ctrl K (⌘ K on macOS) on any page.
  A page matches when it contains every word you type; matches in page titles rank first, then
  topics and headings. A result can take you straight to the section that matched.
- **On this page.** Longer pages list their sections in the "On this page" panel. Each section
  heading also has its own anchor, so you can share a link to one section.
- **Related docs.** Each page lists related topics, for example Supabase and Dart next to Flutter.
- **Next links.** The previous and next links at the end of a page follow the sidebar order, so you
  can read a whole topic, or the whole site, from start to finish.

:::tip
Search with the tool and the task together, such as `supabase policy` or `nuxt runtime config`.
Every word has to match, so two or three precise words find a page faster than a full question.
:::

## Getting started

If you are setting up a new machine or joining one of these projects, work through Getting Started
in this order.

:::steps
1. **Set up your machine**
   Install Git, Node.js, the Flutter SDK and the other tools, then configure your editor. Follow [Setup & Tools](/setup/overview).
2. **Learn the project layout**
   Every project uses the same feature-first structure. Read [Project Structure](/project-structure/overview) before you open a codebase.
3. **Pick a framework**
   Start with the overview of the stack you work in: [Flutter](/flutter/introduction), [Nuxt](/nuxt/introduction) or [Laravel](/laravel/introduction).

```bash
# Check which tools are already installed
git --version
node --version
flutter --version
```
:::

If one of these commands is not recognized, the tool is either missing or not on your `PATH`. The
setup guide covers both cases.

## Explore the docs

:::cards
- :rule: [Conventions](/introduction/conventions) How commands, code, callouts and versions are handled on every page.
- :download: [Setup & Tools](/setup/overview) Install the toolchain on Windows, macOS or Linux and verify it.
- :stacks: [Project Structure](/project-structure/overview) Feature-first folders, clear layers and where config lives.
- :star: [Best Practices](/best-practices/overview) Readable code, reviews, tests and security habits.
- :phone_android: [Flutter](/flutter/introduction) Cross-platform apps from a single Dart codebase.
- :web: [Nuxt](/nuxt/introduction) Vue apps and APIs with server routes built in.
- :dns: [Laravel](/laravel/introduction) PHP web apps and APIs with routing, Eloquent and queues.
:::

## Next steps

- Read [Conventions](/introduction/conventions) to see how commands, placeholders and callouts work on every page.
- Set up your machine with [Setup & Tools](/setup/overview).
- Learn the folder layout shared by every project in [Project Structure](/project-structure/overview).
