# Nheb Panha Skills Hub — System Architecture & Workflow

**Project:** Nheb Panha Portfolio  
**Feature:** Developer Skills Library & Registry  
**Framework:** Nuxt 4 + Tailwind CSS  
**Backend:** Nuxt Server API on Cloudflare Workers  
**Database:** Cloudflare D1  
**Storage:** Workers KV (images); skill files in GitHub and D1  
**Content Format:** Markdown (`SKILL.md`)

> This is the original design. The site first ran on Supabase and now runs on Cloudflare D1, Workers KV
> and the Worker's own sign-in (password or GitHub). Where this document still says Supabase, RLS or
> storage buckets, read D1, checks in the Worker, and KV. What is built, and how to run it, is in
> [SKILLS_REGISTRY.md](SKILLS_REGISTRY.md).

---

## 1. High-Level System Architecture

This architecture describes the complete Skills Hub system, including the public skills library, admin dashboard, Markdown editor, backend API, database, and downloadable skill registry.

```mermaid
flowchart LR
    classDef user fill:#0f172a,stroke:#38bdf8,color:#fff;
    classDef frontend fill:#1e1b4b,stroke:#818cf8,color:#fff;
    classDef backend fill:#064e3b,stroke:#34d399,color:#fff;
    classDef database fill:#701a75,stroke:#f0abfc,color:#fff;

    Developer["Developer / Visitor"]:::user
    Admin["Portfolio Admin"]:::user

    subgraph Frontend ["Nuxt 4 Frontend"]
        Public["Public Skills Library"]:::frontend
        Detail["Skill Details & Preview"]:::frontend
        Dashboard["Admin Dashboard"]:::frontend
        Editor["Markdown Editor"]:::frontend
    end

    subgraph Backend ["Nuxt Server API"]
        Auth["Authentication & Authorization"]:::backend
        SkillAPI["Skills CRUD API"]:::backend
        Search["Search & Filtering"]:::backend
        Publish["Publishing & Version Manager"]:::backend
        Download["Markdown Download API"]:::backend
    end

    subgraph Cloudflare ["Cloudflare"]
        DB[("D1 Database")]:::database
        Storage[("Workers KV: images")]:::database
        RLS["Session & admin checks in the Worker"]:::database
    end

    Developer --> Public
    Public --> Detail
    Admin --> Dashboard
    Dashboard --> Editor

    Public --> SkillAPI
    Public --> Search
    Detail --> Download
    Editor --> Auth
    Editor --> SkillAPI
    SkillAPI --> DB
    Search --> DB
    Publish --> DB
    Publish --> Storage
    Download --> Storage
    DB --> RLS
```

### Main Components

| Component | Responsibility |
|---|---|
| Nuxt 4 | Frontend application |
| Tailwind CSS | UI styling |
| Worker sign-in (`server/utils/auth.ts`) | Admin password or GitHub; GitHub accounts for the skills site |
| Cloudflare D1 | Store skill metadata, versions and their files |
| Workers KV | Store uploaded images |
| Nuxt Server API | Handle backend operations |
| Markdown Renderer | Display SKILL.md content |
| GitHub | Optional source-code synchronization |

---

## 2. Skills Initialization & Creation Flow

The admin can create a new skill through the dashboard.

```mermaid
flowchart TD
    Start(["Create New Skill"]) --> Auth{"Admin authenticated?"}

    Auth -- No --> Login["Redirect to Admin Login"]
    Login --> Auth

    Auth -- Yes --> Form["Open Create Skill Form"]

    Form --> Title["Enter Skill Name"]
    Title --> Description["Enter Description"]
    Description --> Category["Select Category"]
    Category --> Tags["Add Technologies & Tags"]
    Tags --> Version["Set Initial Version"]
    Version --> Editor["Open Markdown Editor"]

    Editor --> Template["Load SKILL.md Template"]
    Template --> Content["Write Skill Instructions"]

    Content --> Validate{"Validate Required Fields?"}

    Validate -- No --> Error["Display Validation Errors"]
    Error --> Editor

    Validate -- Yes --> Preview["Preview Markdown"]
    Preview --> Save["Save as Draft"]
    Save --> DB[("Supabase Database")]
    DB --> Complete(["Skill Created Successfully"])
```

### Skill Metadata

Each skill should contain:

- Name
- Slug
- Description
- Category
- Tags
- Author
- Version
- Markdown content
- Cover image
- Visibility
- Publication status
- Created date
- Updated date

---

## 3. Skills Management Flow

The admin dashboard manages existing skills.

```mermaid
flowchart TD
    Start(["Admin Dashboard"]) --> Load["Fetch Skills from Database"]
    Load --> Display["Display Skills Management Table"]

    Display --> Action{"Select Action"}

    Action -- Edit --> Edit["Open Markdown Editor"]
    Edit --> Update["Update Skill Content"]
    Update --> Validate["Validate Content"]
    Validate --> Save["Save Changes"]

    Action -- Delete --> DeleteConfirm{"Confirm Deletion?"}
    DeleteConfirm -- Yes --> Remove["Delete or Archive Skill"]
    DeleteConfirm -- No --> Display

    Action -- Publish --> PublishCheck{"Content Valid?"}
    PublishCheck -- Yes --> Public["Set Status: Published"]
    PublishCheck -- No --> Display

    Action -- View --> Preview["Open Skill Preview"]

    Save --> Display
    Remove --> Display
    Public --> Display
    Preview --> Display
```

### Admin Dashboard Functions

| Function | Description |
|---|---|
| Create | Add new skills |
| Edit | Update Markdown content |
| Preview | Preview rendered Markdown |
| Publish | Make skills publicly available |
| Unpublish | Hide published skills |
| Archive | Preserve old skills |
| Delete | Remove skills |
| Version History | View previous versions |

---

## 4. Markdown Editor & Validation Engine

The Markdown editor is responsible for creating and maintaining reusable `SKILL.md` documents.

```mermaid
flowchart TD
    Start(["Open Skill Editor"]) --> Load["Load Existing SKILL.md or Template"]

    Load --> Edit["Edit Markdown Content"]

    Edit --> Parse["Parse YAML Frontmatter"]
    Parse --> Validate{"Metadata Valid?"}

    Validate -- No --> MetadataError["Show Metadata Errors"]
    MetadataError --> Edit

    Validate -- Yes --> MarkdownCheck["Validate Markdown Structure"]

    MarkdownCheck --> Structure{"Required Sections Present?"}

    Structure -- No --> Warning["Show Missing Section Warnings"]
    Warning --> Edit

    Structure -- Yes --> Preview["Render Markdown Preview"]

    Preview --> Save{"Save Changes?"}

    Save -- No --> Edit
    Save -- Yes --> Store["Save Content and Metadata"]

    Store --> Version["Create Version Snapshot"]
    Version --> Finish(["Skill Saved"])
```

### Recommended SKILL.md Format

```markdown
---
name: nuxt-development
description: Build modern applications using Nuxt 4.
version: 1.0.0
author: Nheb Panha
category: Web Development
tags:
  - Nuxt
  - Vue
  - TypeScript
---

# Nuxt 4 Development Skill

## Purpose

Build scalable Nuxt 4 applications.

## Technologies

- Nuxt 4
- Vue 3
- TypeScript
- Tailwind CSS

## Instructions

1. Analyze project requirements.
2. Design the application architecture.
3. Create reusable components.
4. Implement server APIs.
5. Integrate database services.
6. Test and optimize.

## Best Practices

- Use TypeScript.
- Follow clean architecture.
- Use reusable components.
- Validate API requests.
- Handle errors properly.

## Examples

Add practical implementation examples.
```

---

## 5. Public Skills Registry — Search & Listing Flow

Visitors can explore published skills without logging in.

```mermaid
flowchart TD
    Start(["Open Skills Hub"]) --> Request["Request Published Skills"]

    Request --> API["Nuxt Skills API"]
    API --> Query["Query Supabase Database"]

    Query --> Filter["Filter Published Skills"]

    Filter --> Display["Display Skills Cards"]

    Display --> Search{"Search or Filter?"}

    Search -- Yes --> Criteria["Keyword / Category / Tags"]
    Criteria --> Query

    Search -- No --> Select{"Select a Skill?"}

    Select -- Yes --> Detail["Open Skill Details"]
    Detail --> Content["Fetch Markdown Content"]
    Content --> Render["Render Skill Documentation"]

    Select -- No --> End(["Continue Browsing"])
    Render --> End
```

### Public Pages

| Route | Purpose |
|---|---|
| `/skills` | Browse all skills |
| `/skills/[slug]` | Skill documentation |
| `/skills/categories` | Browse categories |
| `/skills/tags/[tag]` | Browse by tag |
| `/skills/search` | Search skills |

---

## 6. Download & Distribution Flow

Visitors can copy or download the original Markdown instructions.

```mermaid
flowchart TD
    Start(["Open Skill Details"]) --> Action{"Select Action"}

    Action -- Copy --> Copy["Copy SKILL.md Content"]
    Copy --> Clipboard["Browser Clipboard"]

    Action -- Download --> Download["Request Download API"]
    Download --> Verify["Verify Skill is Published"]
    Verify --> Fetch["Fetch Markdown Content"]
    Fetch --> File["Generate SKILL.md File"]
    File --> Save["Download File"]

    Action -- Install --> Install["Display Installation Guide"]
    Install --> Guide["Provide Supported CLI Instructions"]

    Clipboard --> End(["Complete"])
    Save --> End
    Guide --> End
```

### CLI Distribution

Skills published to the GitHub skills repository install with the registry's own CLI, [`panha-skills`](packages/cli/README.md), or with the general `skills` CLI:

```bash
# Search, browse and inspect
npx panha-skills search nuxt
npx panha-skills list
npx panha-skills info nuxt-development

# Install into the agents detected in this project (or --agent claude-code,cursor, --global)
npx panha-skills add nuxt-development

# Keep installed skills current, or remove them
npx panha-skills list --installed
npx panha-skills update
npx panha-skills remove nuxt-development

# The same skills through the skills CLI: always name the agent (-a), or it reuses
# the agents picked last time and Claude Code may not get the skill
npx skills add panhanheb/myskill --skill nuxt-development -a claude-code
```

How the registry reads GitHub, the CLI's safety rules and the setup steps are in [SKILLS_REGISTRY.md](SKILLS_REGISTRY.md).

---

## 7. Database Architecture

### Database Table: `skills`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| title | TEXT | Skill title |
| slug | TEXT | Unique URL slug |
| description | TEXT | Short description |
| category_id | UUID | Category reference |
| content | TEXT | Markdown content |
| version | TEXT | Current version |
| tags | JSONB | Skill tags |
| cover_image | TEXT | Image URL |
| status | TEXT | draft / published / archived |
| is_public | BOOLEAN | Public visibility |
| author_id | UUID | Admin user |
| created_at | TIMESTAMPTZ | Creation date |
| updated_at | TIMESTAMPTZ | Update date |
| published_at | TIMESTAMPTZ | Publication date |

### Additional Tables

**`skill_categories`**
- id
- name
- slug
- description

**`skill_versions`**
- id
- skill_id
- version
- content
- change_notes
- created_at

**`skill_tags`**
- id
- name
- slug

**`skill_downloads`**
- id
- skill_id
- downloaded_at

### Database Relationships

```mermaid
erDiagram
    USERS ||--o{ SKILLS : creates
    SKILL_CATEGORIES ||--o{ SKILLS : contains
    SKILLS ||--o{ SKILL_VERSIONS : maintains
    SKILLS ||--o{ SKILL_DOWNLOADS : tracks
    SKILLS }o--o{ SKILL_TAGS : categorized_by

    SKILLS {
        uuid id PK
        string title
        string slug
        text description
        text content
        string version
        string status
        boolean is_public
    }

    SKILL_CATEGORIES {
        uuid id PK
        string name
        string slug
    }

    SKILL_VERSIONS {
        uuid id PK
        uuid skill_id FK
        string version
        text content
    }
```

---

## 8. API Architecture

All sensitive database operations should run through Nuxt Server API.

### Skills API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/skills` | List public skills |
| GET | `/api/skills/:slug` | Get skill details |
| POST | `/api/skills` | Create skill |
| PUT | `/api/skills/:id` | Update skill |
| DELETE | `/api/skills/:id` | Delete skill |
| GET | `/api/skills/:id/versions` | List versions |
| POST | `/api/skills/:id/publish` | Publish skill |
| POST | `/api/skills/:id/unpublish` | Unpublish skill |
| GET | `/api/skills/:slug/download` | Download SKILL.md |

### Security Requirements

- Authenticate all admin operations.
- Verify admin permissions on the server.
- Keep the database behind the Worker: the browser never talks to D1 directly.
- Never expose secrets (GitHub token, OAuth client secret) to the browser.
- Validate all API input.
- Sanitize Markdown before rendering HTML.
- Restrict public access to published skills.
- Protect private drafts and version history.

---

## 9. Recommended Project File Structure

```text
nhebpanha-portfolio/
│
├── app/
│   ├── pages/
│   │   ├── skills/
│   │   │   ├── index.vue
│   │   │   ├── [slug].vue
│   │   │   └── categories/
│   │   │       └── index.vue
│   │   │
│   │   └── admin/
│   │       └── skills/
│   │           ├── index.vue
│   │           ├── create.vue
│   │           └── [id].vue
│   │
│   ├── components/
│   │   └── skills/
│   │       ├── SkillCard.vue
│   │       ├── SkillGrid.vue
│   │       ├── SkillSearch.vue
│   │       ├── SkillFilter.vue
│   │       ├── SkillEditor.vue
│   │       ├── SkillPreview.vue
│   │       └── SkillDownload.vue
│   │
│   ├── composables/
│   │   └── useSkills.ts
│   │
│   └── types/
│       └── skill.ts
│
├── server/
│   ├── api/
│   │   └── skills/
│   │       ├── index.get.ts
│   │       ├── index.post.ts
│   │       ├── [slug].get.ts
│   │       ├── [id].put.ts
│   │       ├── [id].delete.ts
│   │       ├── [id]/
│   │       │   ├── publish.post.ts
│   │       │   └── versions.get.ts
│   │       └── [slug]/
│   │           └── download.get.ts
│   │
│   └── utils/
│       ├── supabase.ts
│       ├── auth.ts
│       └── markdown.ts
│
├── shared/
│   └── types/
│       └── skill.ts
│
├── supabase/
│   ├── migrations/
│   └── seed.sql
│
├── public/
│   └── images/
│
├── nuxt.config.ts
├── package.json
└── README.md
```

---

## 10. Complete Development Roadmap

| Phase | Development | Priority |
|---|---|---|
| 1 | Skills Hub UI and responsive layout | High |
| 2 | Skills listing, search and filters | High |
| 3 | Markdown editor and preview | High |
| 4 | Supabase database integration | High |
| 5 | Authentication and admin dashboard | High |
| 6 | Create, update and delete skills | High |
| 7 | Publish and unpublish skills | High |
| 8 | Markdown download and copy | High |
| 9 | Skill version management | Medium |
| 10 | Public registry and CLI ([SKILLS_REGISTRY.md](SKILLS_REGISTRY.md)) | Done |

### Final Architecture

```mermaid
flowchart TD
    Start(["Nheb Panha Skills Hub"])

    Start --> Public["Public Skills Library"]
    Start --> Admin["Admin Management"]

    Public --> Search["Search & Categories"]
    Search --> Details["Skill Documentation"]
    Details --> Download["Copy / Download"]

    Admin --> Auth["Admin Authentication"]
    Auth --> Create["Create & Edit Skills"]
    Create --> Editor["Markdown Editor"]
    Editor --> Validate["Validate SKILL.md"]
    Validate --> Publish["Publish / Save Draft"]

    Publish --> DB[("Supabase PostgreSQL")]
    Publish --> Storage[("Supabase Storage")]

    DB --> Public
    Storage --> Details
```

**Project Goal:** Transform Nheb Panha's portfolio into a personal developer skills platform where reusable AI instructions, programming knowledge, frameworks, and development workflows can be created, managed, documented, and shared with the developer community.

**Future Direction:** Build a reusable skills registry compatible with supported AI coding agents and developer tools.
