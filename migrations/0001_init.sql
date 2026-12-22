-- =====================================================================
-- Cloudflare D1 (SQLite) schema for the portfolio, converted from the old
-- Supabase (Postgres) schema. Applied with:
--   npm run db:migrate:local   (nuxt dev)
--   npm run db:migrate         (production)
--
-- Conventions (SQLite has no UUID, TIMESTAMPTZ, JSONB or BOOLEAN types):
--   ids     TEXT UUIDs made by the Worker (crypto.randomUUID()).
--   times   TEXT, ISO 8601 in UTC: 2026-12-22T08:00:00.000Z (sorts as text).
--   JSON    TEXT holding JSON (arrays and objects).
--   flags   INTEGER 0 / 1.
-- There is no row level security: the browser never talks to D1. Every read
-- and write goes through the Worker's API (server/api), which checks the
-- signed-in session (server/utils/auth.ts) and validates the input.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Portfolio content (/admin -> Website, Experience, Research, Projects, Blog)
-- ---------------------------------------------------------------------
CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT DEFAULT 'logos:flutter',
    logo TEXT,
    link TEXT DEFAULT '#',
    github_url TEXT DEFAULT '#',
    demo_url TEXT,
    status TEXT,
    featured INTEGER DEFAULT 1,
    tags TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE blog_posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    read_time TEXT DEFAULT '5 min read',
    published_at TEXT DEFAULT 'Jul 2025',
    author TEXT DEFAULT 'Nheb Panha',
    tags TEXT NOT NULL DEFAULT '[]',
    icon TEXT DEFAULT 'logos:flutter',
    cover_image TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One JSON document per website section (profile, hero, about, ...); Khmer rows are "<section>:km".
CREATE TABLE site_content (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE experiences (
    id TEXT PRIMARY KEY,
    period TEXT NOT NULL,
    role TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT DEFAULT '',
    type TEXT DEFAULT 'Full-time',
    summary TEXT DEFAULT '',
    highlights TEXT NOT NULL DEFAULT '[]',
    tech_stack TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE research (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    title_km TEXT,
    summary TEXT DEFAULT '',
    summary_km TEXT,
    category TEXT DEFAULT 'Research',
    authors TEXT DEFAULT '',
    venue TEXT DEFAULT '',
    year TEXT DEFAULT '',
    status TEXT DEFAULT 'Published',
    link TEXT,
    cover_image TEXT,
    featured INTEGER DEFAULT 1,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ---------------------------------------------------------------------
-- Inbox (/admin -> Messages, Chatbot inbox)
-- ---------------------------------------------------------------------
CREATE TABLE contact_submissions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'General Inquiry',
    status TEXT DEFAULT 'unread',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX contact_submissions_status_idx ON contact_submissions (status);

-- Each visitor's chat has a random session_id kept in their browser.
CREATE TABLE chat_logs (
    id TEXT PRIMARY KEY,
    user_prompt TEXT NOT NULL,
    bot_response TEXT NOT NULL,
    session_id TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX chat_logs_session_idx ON chat_logs (session_id, created_at);

-- Admin replies; a visitor's chat window reads the replies of its own session only.
CREATE TABLE chat_replies (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX chat_replies_session_idx ON chat_replies (session_id, created_at);

-- ---------------------------------------------------------------------
-- Accounts and sign-in (server/utils/auth.ts)
-- ---------------------------------------------------------------------
-- Who may open /admin. Sign in with the password (scripts/admin-password.mjs sets it), or with
-- GitHub when one of the GitHub account's verified emails is listed here. Emails are lowercase.
CREATE TABLE admin_users (
    email TEXT PRIMARY KEY CHECK (email = lower(email)),
    password_hash TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Developer accounts on the skills site (GitHub sign-in). They only hold their own favorites
-- and installed skills; admin rights come from admin_users, never from having an account.
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    github_id INTEGER UNIQUE,
    login TEXT,
    name TEXT NOT NULL DEFAULT '',
    email TEXT,
    emails TEXT NOT NULL DEFAULT '[]',          -- verified emails (JSON array, lowercase)
    avatar_url TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX users_email_idx ON users (email);

-- One row per signed-in browser. The cookie holds a random token; only its SHA-256 is stored.
-- A session belongs to a GitHub account (user_id) or to an admin's password sign-in (admin_email).
CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users (id) ON DELETE CASCADE,
    admin_email TEXT REFERENCES admin_users (email) ON DELETE CASCADE ON UPDATE CASCADE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    expires_at TEXT NOT NULL,
    CHECK ((user_id IS NULL) <> (admin_email IS NULL))
);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- ---------------------------------------------------------------------
-- Skills registry (skill.<domain>, /admin -> Skills; see SKILLS_REGISTRY.md)
-- Slugs, tags and files are validated by the Worker (shared/skillFormat.ts, shared/skillFiles.ts).
-- ---------------------------------------------------------------------
CREATE TABLE skill_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE skills (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE CHECK (length(slug) <= 64),
    description TEXT NOT NULL DEFAULT '',
    category_id TEXT REFERENCES skill_categories (id) ON DELETE SET NULL,
    content TEXT NOT NULL DEFAULT '',               -- the Markdown body (the frontmatter is built from the columns)
    files TEXT NOT NULL DEFAULT '[]',               -- extra files: JSON array of { path, content }
    version TEXT NOT NULL DEFAULT '1.0.0',
    tags TEXT NOT NULL DEFAULT '[]',
    cover_image TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    is_public INTEGER NOT NULL DEFAULT 1,           -- 0 = unlisted: published, but only reachable by its link
    featured INTEGER NOT NULL DEFAULT 0,
    author TEXT NOT NULL DEFAULT 'Nheb Panha',
    author_id TEXT,                                 -- who created it (informational)
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    published_at TEXT
);
CREATE INDEX skills_status_idx ON skills (status, is_public);

-- One snapshot per version: the whole SKILL.md (frontmatter + body) and its files as saved.
CREATE TABLE skill_versions (
    id TEXT PRIMARY KEY,
    skill_id TEXT NOT NULL REFERENCES skills (id) ON DELETE CASCADE,
    version TEXT NOT NULL,
    content TEXT NOT NULL,
    files TEXT NOT NULL DEFAULT '[]',
    change_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (skill_id, version)
);

-- Every tag used so far, so the same tag keeps one spelling across skills.
CREATE TABLE skill_tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE
);

-- Downloads of skills written in /admin (the admin's per-skill count).
CREATE TABLE skill_downloads (
    id TEXT PRIMARY KEY,
    skill_id TEXT NOT NULL REFERENCES skills (id) ON DELETE CASCADE,
    downloaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX skill_downloads_skill_idx ON skill_downloads (skill_id);

-- Admin switches (featured / hidden) for any skill slug, wherever the skill comes from.
CREATE TABLE skill_curation (
    slug TEXT PRIMARY KEY CHECK (length(slug) <= 64),
    featured INTEGER,                               -- null = use the SKILL.md / editor value
    hidden INTEGER NOT NULL DEFAULT 0,              -- 1 = unlisted (link and CLI still work)
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Anonymous install events (CLI and site downloads): the slug, agent ids and time only.
CREATE TABLE skill_installs (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL CHECK (length(slug) <= 64),
    source TEXT NOT NULL CHECK (source IN ('cli', 'web')),
    agents TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX skill_installs_slug_idx ON skill_installs (slug, created_at);

-- A signed-in user's favorite skills.
CREATE TABLE skill_favorites (
    user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (length(slug) <= 64),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (user_id, slug)
);
CREATE INDEX skill_favorites_slug_idx ON skill_favorites (slug);

-- What a signed-in user installed (imported from `npx panha-skills dashboard`).
CREATE TABLE user_installed_skills (
    user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (length(slug) <= 64),
    agent TEXT NOT NULL CHECK (length(agent) BETWEEN 1 AND 32),
    scope TEXT NOT NULL CHECK (scope IN ('project', 'global')),
    version TEXT NOT NULL DEFAULT '1.0.0' CHECK (length(version) <= 50),
    installed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (user_id, slug, agent, scope)
);

-- ---------------------------------------------------------------------
-- Docs (doc.<domain>, /admin -> Docs; see DOCS.md)
-- A topic sits in a sidebar section and holds ordered pages; its first page is the overview.
-- Lengths, slugs and the cover link are checked by the Worker (shared/docs.ts).
-- ---------------------------------------------------------------------
CREATE TABLE doc_topics (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE CHECK (length(slug) <= 60),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 300),
    section TEXT NOT NULL DEFAULT 'General' CHECK (length(section) BETWEEN 1 AND 60),
    icon TEXT NOT NULL DEFAULT 'description' CHECK (length(icon) <= 80),
    tags TEXT NOT NULL DEFAULT '[]',
    related TEXT NOT NULL DEFAULT '[]',             -- other topic slugs
    cover_image TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    sort INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE doc_pages (
    id TEXT PRIMARY KEY,
    topic_id TEXT NOT NULL REFERENCES doc_topics (id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (length(slug) <= 60),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 300),
    body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 200000),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    sort INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (topic_id, slug)
);
CREATE INDEX doc_pages_topic_sort_idx ON doc_pages (topic_id, sort);
