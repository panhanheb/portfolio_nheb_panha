-- =====================================================================
-- SUPABASE DATABASE SCHEMA FOR NHEB PANHA PORTFOLIO
-- Execute this SQL script in your Supabase SQL Editor.
-- Safe to re-run: tables, columns, policies and seed rows are only created once.
-- =====================================================================

-- 1. Create Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT DEFAULT 'logos:flutter',
    logo TEXT,
    link TEXT DEFAULT '#',
    github_url TEXT DEFAULT '#',
    demo_url TEXT,
    status TEXT,
    featured BOOLEAN DEFAULT true,
    tags JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Columns added later (safe to re-run on an existing table)
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS logo TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS demo_url TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS status TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS projects_title_key ON public.projects (title);

-- Enable RLS for projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Allow public read access to projects
DROP POLICY IF EXISTS "Allow public read access to projects" ON public.projects;
CREATE POLICY "Allow public read access to projects"
ON public.projects FOR SELECT 
USING (true);

-- 2. Create Contact Submissions Table
CREATE TABLE IF NOT EXISTS public.contact_submissions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'General Inquiry',
    status TEXT DEFAULT 'unread',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for contact submissions
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert contact submissions
DROP POLICY IF EXISTS "Allow public to submit contact messages" ON public.contact_submissions;
CREATE POLICY "Allow public to submit contact messages" 
ON public.contact_submissions FOR INSERT 
WITH CHECK (true);

-- 3. Create AI Chat Logs Table
CREATE TABLE IF NOT EXISTS public.chat_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_prompt TEXT NOT NULL,
    bot_response TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for chat logs
ALTER TABLE public.chat_logs ENABLE ROW LEVEL SECURITY;

-- Allow public insert for chat logs
DROP POLICY IF EXISTS "Allow public to record chat logs" ON public.chat_logs;
CREATE POLICY "Allow public to record chat logs" 
ON public.chat_logs FOR INSERT 
WITH CHECK (true);


-- =====================================================================
-- ADMIN ACCESS (used by the /admin dashboard)
-- 1. Create your login in Supabase: Authentication -> Users -> Add user
--    (email + password, tick "Auto confirm user").
-- 2. Make sure that same email is listed in admin_users below.
-- 3. Authentication -> Sign In / Providers -> "Allow new users to sign up": keep it OFF unless
--    you want developer accounts on the skills site (SKILLS_REGISTRY.md, 4.4). is_admin() trusts
--    the signed-in email, so if you turn it on, keep "Confirm email" on, and only add an email to
--    admin_users once its account exists (else someone else could sign up with it first).
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.admin_users (
    email TEXT PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS on with no policies: nobody can read or edit this list through the API.
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Change this to the email you sign in to /admin with (add more rows for more admins).
INSERT INTO public.admin_users (email) VALUES ('nhebpanha78@gmail.com')
ON CONFLICT (email) DO NOTHING;

-- True when the signed-in user's email is in admin_users.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.admin_users
        WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM public;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Admins can create, read, update and delete everything the dashboard manages.
DROP POLICY IF EXISTS "Admins manage projects" ON public.projects;
CREATE POLICY "Admins manage projects" ON public.projects
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage contact submissions" ON public.contact_submissions;
CREATE POLICY "Admins manage contact submissions" ON public.contact_submissions
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage chat logs" ON public.chat_logs;
CREATE POLICY "Admins manage chat logs" ON public.chat_logs
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


-- =====================================================================
-- SAMPLE SEED DATA FOR PROJECTS
-- =====================================================================

INSERT INTO public.projects (title, category, description, icon, link, github_url, featured, tags)
VALUES
(
    'RED ANT Express',
    'E-Commerce',
    'Customer shopping app for the RED ANT Express e-commerce platform: browse products, add them to the cart, check out and track orders through to delivery.',
    'devicon:flutter',
    '#',
    '#',
    true,
    '[{"name":"Flutter","icon":"devicon:flutter"},{"name":"Dart","icon":"logos:dart"}]'::jsonb
),
(
    'RED ANT Merchant',
    'Merchant App',
    'Seller app for RED ANT Express that lets merchants manage their products and incoming orders, and prepare each order for delivery.',
    'devicon:flutter',
    '#',
    '#',
    true,
    '[{"name":"Flutter","icon":"devicon:flutter"},{"name":"Dart","icon":"logos:dart"}]'::jsonb
),
(
    'RED ANT Driver',
    'Delivery App',
    'Driver app for RED ANT Express for accepting delivery jobs, picking up orders from merchants and updating each order through to drop-off.',
    'devicon:flutter',
    '#',
    '#',
    true,
    '[{"name":"Flutter","icon":"devicon:flutter"},{"name":"Dart","icon":"logos:dart"}]'::jsonb
),
(
    'E-Shop Native',
    'E-Commerce',
    'Native mobile shopping app for Android and iOS covering product browsing, cart and checkout.',
    'logos:kotlin-icon',
    '#',
    '#',
    true,
    '[{"name":"Kotlin","icon":"logos:kotlin-icon"},{"name":"Swift","icon":"logos:swift"}]'::jsonb
)
ON CONFLICT (title) DO NOTHING;

-- Project logos (images live in public/image/projects/)
UPDATE public.projects SET logo = '/image/projects/red-ant-express.png'  WHERE title = 'RED ANT Express';
UPDATE public.projects SET logo = '/image/projects/red-ant-merchant.png' WHERE title = 'RED ANT Merchant';
UPDATE public.projects SET logo = '/image/projects/red-ant-driver.png'   WHERE title = 'RED ANT Driver';
UPDATE public.projects SET logo = '/image/projects/e-shop-native.png'    WHERE title = 'E-Shop Native';


-- 4. Create Blog Posts Table
CREATE TABLE IF NOT EXISTS public.blog_posts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    read_time TEXT DEFAULT '5 min read',
    published_at TEXT DEFAULT 'Jul 2025',
    author TEXT DEFAULT 'Nheb Panha',
    tags JSONB DEFAULT '[]'::jsonb,
    icon TEXT DEFAULT 'logos:flutter',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for blog_posts
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

-- Allow public read access to blog posts
DROP POLICY IF EXISTS "Allow public read access to blog_posts" ON public.blog_posts;
CREATE POLICY "Allow public read access to blog_posts"
ON public.blog_posts FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Admins manage blog posts" ON public.blog_posts;
CREATE POLICY "Admins manage blog posts" ON public.blog_posts
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO public.blog_posts (title, slug, category, summary, content, read_time, published_at, author, tags, icon)
VALUES
(
    'Building Real-Time Mobile Apps with Flutter & Supabase',
    'flutter-supabase-realtime',
    'Mobile Architecture',
    'A practical guide to implementing BLoC state isolation, Supabase Row-Level Security (RLS), and offline-first Hive caching in Flutter production apps.',
    'Building real-time mobile applications requires a decoupled architecture that balances UI responsiveness, local data caching, and secure cloud synchronization.',
    '5 min read',
    'Jul 2025',
    'Nheb Panha',
    '["Flutter", "Supabase", "BLoC", "PostgreSQL"]'::jsonb,
    'logos:flutter'
),
(
    'Optimizing Nuxt 3 SSR & Glassmorphism Design Tokens',
    'nuxt3-ssr-glassmorphism',
    'Frontend Engineering',
    'How to craft ultra-fast Vue 3 applications using Nuxt 3 server-side rendering, dynamic dark mode themes, and performance-first CSS glass utilities.',
    'Modern web interfaces must deliver immediate visual impact without sacrificing Lighthouse web vitals or page transition speeds.',
    '4 min read',
    'Jun 2025',
    'Nheb Panha',
    '["Nuxt 3", "Vue 3", "Tailwind CSS", "SSR"]'::jsonb,
    'logos:nuxt-icon'
)
ON CONFLICT (slug) DO NOTHING;


-- =====================================================================
-- 5. WEBSITE CONTENT (edited from /admin -> Website)
-- One JSON document per section: profile, hero, about, skills, contact, footer.
-- Missing keys fall back to the defaults built into the site.
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.site_content (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to site_content" ON public.site_content;
CREATE POLICY "Allow public read access to site_content" ON public.site_content
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage site content" ON public.site_content;
CREATE POLICY "Admins manage site content" ON public.site_content
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


-- =====================================================================
-- 6. EXPERIENCE TIMELINE (edited from /admin -> Experience)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.experiences (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    period TEXT NOT NULL,
    role TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT DEFAULT '',
    type TEXT DEFAULT 'Full-time',
    summary TEXT DEFAULT '',
    highlights JSONB DEFAULT '[]'::jsonb,
    tech_stack JSONB DEFAULT '[]'::jsonb,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to experiences" ON public.experiences;
CREATE POLICY "Allow public read access to experiences" ON public.experiences
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage experiences" ON public.experiences;
CREATE POLICY "Admins manage experiences" ON public.experiences
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Seed the timeline once (only when the table is empty).
INSERT INTO public.experiences (period, role, company, location, type, summary, highlights, tech_stack, sort_order)
SELECT * FROM (VALUES
    ('2025 — Present', 'Senior Flutter & Supabase Developer', 'Cross-Platform Mobile Ecosystems', 'Phnom Penh / Remote', 'Full-time',
     'Building high-performance Flutter mobile applications with real-time Supabase PostgreSQL synchronisation, biometric security, BLoC state isolation and offline caching.',
     '["Engineered a FinTech mobile wallet handling real-time WebSocket transaction feeds.","Designed row-level security (RLS) policies for Supabase PostgreSQL schemas.","Optimised local Hive/Isar caching, reducing initial launch time by 38%."]'::jsonb,
     '["Flutter","Dart","Supabase","PostgreSQL","Firebase","BLoC"]'::jsonb, 1),
    ('2024 — 2025', 'Full-Stack Nuxt & Vue Engineer', 'Enterprise SaaS Solutions', 'Phnom Penh', 'Full-time',
     'Developed modular server-rendered web applications in Nuxt 3 and Vue 3, with a custom design system and payment gateway integrations.',
     '["Built responsive web portals serving over 50,000 monthly sessions with sub-second page loads.","Integrated Pinia state management with persisted storage for reliable session retention.","Created reusable design tokens and a dark/light theme system."]'::jsonb,
     '["Nuxt 3","Vue 3","TypeScript","Tailwind CSS","Pinia","REST API"]'::jsonb, 2),
    ('2023 — 2024', 'Backend & Database Developer', 'Cloud Infrastructure & API Services', 'Phnom Penh', 'Full-time',
     'Built REST APIs in Laravel and Node.js with database indexing, background queue jobs and automated Telegram alerting.',
     '["Built financial accounting API endpoints processing daily transactions within atomic database transactions.","Optimised SQL queries and compound indexes, cutting database response latency by 40%.","Integrated Telegram bot alerts for immediate production error reporting."]'::jsonb,
     '["Laravel","Node.js","MySQL","PostgreSQL","Redis","Telegram API"]'::jsonb, 3),
    ('2022 — 2023', 'Junior Mobile & Web Developer', 'Digital Product Innovation Lab', 'Phnom Penh', 'Full-time',
     'Created cross-platform UI components from high-fidelity Figma designs and set up continuous integration with GitHub Actions.',
     '["Built 15+ reusable Flutter UI widget packages following a shared design system.","Automated multi-platform builds using GitHub Actions CI/CD pipelines."]'::jsonb,
     '["Flutter","JavaScript","HTML/CSS","Git","GitHub Actions","Figma"]'::jsonb, 4)
) AS seed(period, role, company, location, type, summary, highlights, tech_stack, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.experiences);


-- =====================================================================
-- 7. IMAGE UPLOADS (Supabase Storage bucket "media", used by /admin)
-- Anyone can view images; only admins can upload, replace or delete them.
-- =====================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('media', 'media', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'])
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read media" ON storage.objects;
CREATE POLICY "Public read media" ON storage.objects
FOR SELECT USING (bucket_id = 'media');

DROP POLICY IF EXISTS "Admins upload media" ON storage.objects;
CREATE POLICY "Admins upload media" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'media' AND public.is_admin());

DROP POLICY IF EXISTS "Admins update media" ON storage.objects;
CREATE POLICY "Admins update media" ON storage.objects
FOR UPDATE TO authenticated USING (bucket_id = 'media' AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete media" ON storage.objects;
CREATE POLICY "Admins delete media" ON storage.objects
FOR DELETE TO authenticated USING (bucket_id = 'media' AND public.is_admin());

-- Cover image for blog posts
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS cover_image TEXT;


-- =====================================================================
-- 8. LIVE REPLIES TO CHATBOT CONVERSATIONS (/admin -> Chat logs)
-- Each visitor's chat has a random session_id stored in their browser.
-- Admins reply in /admin; the visitor's chat window fetches replies for
-- its own session_id only (via get_chat_replies), so nobody can read others'.
-- =====================================================================
ALTER TABLE public.chat_logs ADD COLUMN IF NOT EXISTS session_id TEXT;
CREATE INDEX IF NOT EXISTS chat_logs_session_idx ON public.chat_logs (session_id, created_at);

CREATE TABLE IF NOT EXISTS public.chat_replies (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_replies_session_idx ON public.chat_replies (session_id, created_at);

-- RLS on: only admins can read/write the table directly.
ALTER TABLE public.chat_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage chat replies" ON public.chat_replies;
CREATE POLICY "Admins manage chat replies" ON public.chat_replies
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Visitors fetch replies for their own (unguessable) session id only.
CREATE OR REPLACE FUNCTION public.get_chat_replies(p_session TEXT, p_since TIMESTAMPTZ DEFAULT '1970-01-01')
RETURNS TABLE (id UUID, message TEXT, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.id, r.message, r.created_at
    FROM public.chat_replies r
    WHERE length(p_session) >= 20
      AND r.session_id = p_session
      AND r.created_at > p_since
    ORDER BY r.created_at
    LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.get_chat_replies(TEXT, TIMESTAMPTZ) FROM public;
GRANT EXECUTE ON FUNCTION public.get_chat_replies(TEXT, TIMESTAMPTZ) TO anon, authenticated;


-- =====================================================================
-- 9. RESEARCH & PUBLICATIONS (/admin -> Research)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.research (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    title_km TEXT,                       -- optional Khmer title
    summary TEXT DEFAULT '',
    summary_km TEXT,                     -- optional Khmer summary
    category TEXT DEFAULT 'Research',    -- e.g. Machine Learning, Mobile, Data
    authors TEXT DEFAULT '',             -- e.g. "N. Panha, S. Dara et al."
    venue TEXT DEFAULT '',               -- journal, conference or university
    year TEXT DEFAULT '',
    status TEXT DEFAULT 'Published',     -- Published, Under review, In progress, Thesis
    link TEXT,                           -- paper / DOI / PDF URL
    cover_image TEXT,
    featured BOOLEAN DEFAULT true,       -- false = hidden from the website
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.research ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to research" ON public.research;
CREATE POLICY "Allow public read access to research" ON public.research
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage research" ON public.research;
CREATE POLICY "Admins manage research" ON public.research
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


-- =====================================================================
-- 10. SKILLS REGISTRY (skill.<domain>, /admin -> Skills; see registry.md)
-- Anyone can read published skills (listed or unlisted) and categories.
-- Drafts, archived skills, version history, the tag list and download
-- counts are admin-only. Downloads are recorded through
-- record_skill_download(), which only counts published skills.
-- Until these tables exist, the site serves the repo's agent/*.md files;
-- after running this, open /admin -> Skills and import them.
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.skill_categories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.skills (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 64),
    description TEXT NOT NULL DEFAULT '',
    category_id UUID REFERENCES public.skill_categories (id) ON DELETE SET NULL,
    content TEXT NOT NULL DEFAULT '',                -- the Markdown body (the frontmatter is built from the columns)
    version TEXT NOT NULL DEFAULT '1.0.0',
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    cover_image TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    is_public BOOLEAN NOT NULL DEFAULT true,         -- false = unlisted: published, but only reachable by its link
    featured BOOLEAN NOT NULL DEFAULT false,         -- the big card at the top of the skills site
    author TEXT NOT NULL DEFAULT 'Nheb Panha',
    author_id UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS skills_status_idx ON public.skills (status, is_public);

-- One snapshot per version: the whole SKILL.md (frontmatter + body) as it was saved.
CREATE TABLE IF NOT EXISTS public.skill_versions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    skill_id UUID NOT NULL REFERENCES public.skills (id) ON DELETE CASCADE,
    version TEXT NOT NULL,
    content TEXT NOT NULL,
    change_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (skill_id, version)
);

-- Every tag used so far, so the same tag keeps one spelling across skills.
CREATE TABLE IF NOT EXISTS public.skill_tags (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.skill_downloads (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    skill_id UUID NOT NULL REFERENCES public.skills (id) ON DELETE CASCADE,
    downloaded_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS skill_downloads_skill_idx ON public.skill_downloads (skill_id);

-- Keep updated_at current on every change.
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS skills_touch_updated_at ON public.skills;
CREATE TRIGGER skills_touch_updated_at BEFORE UPDATE ON public.skills
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.skill_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_downloads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to skill categories" ON public.skill_categories;
CREATE POLICY "Allow public read access to skill categories" ON public.skill_categories
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read access to published skills" ON public.skills;
CREATE POLICY "Allow public read access to published skills" ON public.skills
FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Admins manage skill categories" ON public.skill_categories;
CREATE POLICY "Admins manage skill categories" ON public.skill_categories
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage skills" ON public.skills;
CREATE POLICY "Admins manage skills" ON public.skills
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage skill versions" ON public.skill_versions;
CREATE POLICY "Admins manage skill versions" ON public.skill_versions
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage skill tags" ON public.skill_tags;
CREATE POLICY "Admins manage skill tags" ON public.skill_tags
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage skill downloads" ON public.skill_downloads;
CREATE POLICY "Admins manage skill downloads" ON public.skill_downloads
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Count a download (Download button, install command). Published skills only.
CREATE OR REPLACE FUNCTION public.record_skill_download(p_slug TEXT)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
    INSERT INTO public.skill_downloads (skill_id)
    SELECT s.id FROM public.skills s
    WHERE s.slug = p_slug AND s.status = 'published';
$$;

REVOKE ALL ON FUNCTION public.record_skill_download(TEXT) FROM public;
GRANT EXECUTE ON FUNCTION public.record_skill_download(TEXT) TO anon, authenticated;

-- Downloads per skill for the admin list (RLS on skill_downloads: other users get no rows).
CREATE OR REPLACE FUNCTION public.skill_download_counts()
RETURNS TABLE (skill_id UUID, downloads BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
    SELECT d.skill_id, count(*) FROM public.skill_downloads d GROUP BY d.skill_id;
$$;

REVOKE ALL ON FUNCTION public.skill_download_counts() FROM public;
GRANT EXECUTE ON FUNCTION public.skill_download_counts() TO authenticated;


-- =====================================================================
-- 11. SKILLS REGISTRY: GITHUB, STATS AND USER DASHBOARDS (see SKILLS_REGISTRY.md)
-- Skill files live in the public GitHub repository; the database only keeps what
-- needs to persist:
--   skill_curation          admin switches (featured / hidden) for any skill slug
--   skill_installs          anonymous install events (CLI and site downloads)
--   skill_favorites         a signed-in user's favorite skills
--   user_installed_skills   what a signed-in user installed (imported from the CLI)
-- Public counts come from skill_public_stats(), never from the raw tables.
-- Dashboards need Supabase Auth sign-ups (GitHub provider and/or email). Admin rights
-- still come only from admin_users, so new accounts can't reach /admin.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.skill_curation (
    slug TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 64),
    featured BOOLEAN,                                  -- null = use the SKILL.md / editor value
    hidden BOOLEAN NOT NULL DEFAULT false,             -- true = unlisted (link and CLI still work)
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

DROP TRIGGER IF EXISTS skill_curation_touch_updated_at ON public.skill_curation;
CREATE TRIGGER skill_curation_touch_updated_at BEFORE UPDATE ON public.skill_curation
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.skill_installs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 64),
    source TEXT NOT NULL CHECK (source IN ('cli', 'web')),
    agents TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS skill_installs_slug_idx ON public.skill_installs (slug, created_at);

CREATE TABLE IF NOT EXISTS public.skill_favorites (
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (user_id, slug)
);
CREATE INDEX IF NOT EXISTS skill_favorites_slug_idx ON public.skill_favorites (slug);

CREATE TABLE IF NOT EXISTS public.user_installed_skills (
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 64),
    agent TEXT NOT NULL CHECK (agent ~ '^[a-z0-9-]{1,32}$'),
    scope TEXT NOT NULL CHECK (scope IN ('project', 'global')),
    version TEXT NOT NULL DEFAULT '1.0.0' CHECK (length(version) <= 50),
    installed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (user_id, slug, agent, scope)
);

DROP TRIGGER IF EXISTS user_installed_skills_touch_updated_at ON public.user_installed_skills;
CREATE TRIGGER user_installed_skills_touch_updated_at BEFORE UPDATE ON public.user_installed_skills
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.skill_curation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_installs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_installed_skills ENABLE ROW LEVEL SECURITY;

-- Curation: the public site reads it (with the anon key); only admins change it.
DROP POLICY IF EXISTS "Allow public read access to skill curation" ON public.skill_curation;
CREATE POLICY "Allow public read access to skill curation" ON public.skill_curation
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage skill curation" ON public.skill_curation;
CREATE POLICY "Admins manage skill curation" ON public.skill_curation
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Install events: written only through record_skill_install(); admins can read them.
DROP POLICY IF EXISTS "Admins read skill installs" ON public.skill_installs;
CREATE POLICY "Admins read skill installs" ON public.skill_installs
FOR SELECT TO authenticated USING (public.is_admin());

-- Favorites and installed skills: each user sees and changes only their own rows.
DROP POLICY IF EXISTS "Users read their favorites" ON public.skill_favorites;
CREATE POLICY "Users read their favorites" ON public.skill_favorites
FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users add favorites" ON public.skill_favorites;
CREATE POLICY "Users add favorites" ON public.skill_favorites
FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users remove favorites" ON public.skill_favorites;
CREATE POLICY "Users remove favorites" ON public.skill_favorites
FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage their installed skills" ON public.user_installed_skills;
CREATE POLICY "Users manage their installed skills" ON public.user_installed_skills
FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Count one install. Called by the site's server (anon key) for CLI and download events,
-- after it checked the skill exists. Inputs are validated again here.
CREATE OR REPLACE FUNCTION public.record_skill_install(p_slug TEXT, p_agents TEXT[], p_source TEXT)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF p_slug IS NULL OR p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_slug) > 64 THEN
        RAISE EXCEPTION 'invalid slug';
    END IF;
    IF p_source NOT IN ('cli', 'web') THEN
        RAISE EXCEPTION 'invalid source';
    END IF;
    IF coalesce(array_length(p_agents, 1), 0) > 10
       OR EXISTS (SELECT 1 FROM unnest(coalesce(p_agents, '{}')) a WHERE a !~ '^[a-z0-9-]{1,32}$') THEN
        RAISE EXCEPTION 'invalid agents';
    END IF;
    INSERT INTO public.skill_installs (slug, source, agents) VALUES (p_slug, p_source, coalesce(p_agents, '{}'));
END;
$$;

REVOKE ALL ON FUNCTION public.record_skill_install(TEXT, TEXT[], TEXT) FROM public;
GRANT EXECUTE ON FUNCTION public.record_skill_install(TEXT, TEXT[], TEXT) TO anon, authenticated;

-- Public popularity numbers per slug: totals only, never who or when.
CREATE OR REPLACE FUNCTION public.skill_public_stats()
RETURNS TABLE (slug TEXT, installs BIGINT, installs_week BIGINT, favorites BIGINT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    WITH i AS (
        SELECT s.slug,
               count(*) AS installs,
               count(*) FILTER (WHERE s.created_at > now() - interval '7 days') AS installs_week
        FROM public.skill_installs s
        GROUP BY s.slug
    ),
    f AS (
        SELECT fv.slug, count(*) AS favorites FROM public.skill_favorites fv GROUP BY fv.slug
    )
    SELECT coalesce(i.slug, f.slug), coalesce(i.installs, 0), coalesce(i.installs_week, 0), coalesce(f.favorites, 0)
    FROM i FULL OUTER JOIN f ON f.slug = i.slug;
$$;

REVOKE ALL ON FUNCTION public.skill_public_stats() FROM public;
GRANT EXECUTE ON FUNCTION public.skill_public_stats() TO anon, authenticated;


-- =====================================================================
-- 12. SKILL FILES (see SKILLS_REGISTRY.md)
-- Extra files of a skill written in /admin (references/*.md and other text
-- files next to SKILL.md), stored as a JSON array of { path, content }.
-- They are kept in each version's snapshot, shown on the skill's page, and
-- committed next to SKILL.md by "Publish to GitHub". Paths, types and sizes
-- are checked by the server (shared/skillFiles.ts) before they are saved.
-- The existing policies apply: anyone can read the files of a published
-- skill; only admins can write them. Needs sections 10 and 11.
-- =====================================================================
ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS files JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.skill_versions ADD COLUMN IF NOT EXISTS files JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.skills DROP CONSTRAINT IF EXISTS skills_files_is_array;
ALTER TABLE public.skills ADD CONSTRAINT skills_files_is_array CHECK (jsonb_typeof(files) = 'array');
ALTER TABLE public.skill_versions DROP CONSTRAINT IF EXISTS skill_versions_files_is_array;
ALTER TABLE public.skill_versions ADD CONSTRAINT skill_versions_files_is_array CHECK (jsonb_typeof(files) = 'array');

-- Let PostgREST see the new columns right away.
NOTIFY pgrst, 'reload schema';


-- =====================================================================
-- 13. DOCS (doc.<domain>, /admin -> Docs; see DOCS.md)
-- A topic (Flutter, Laravel, ...) sits in a sidebar section and holds
-- ordered pages; its first page is the overview. Anyone can read
-- published topics and the published pages of published topics; only
-- admins can write. The docs site shows only what is published here:
-- after running this, open /admin -> Docs and add a topic.
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.doc_topics (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 60),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 300),
    section TEXT NOT NULL DEFAULT 'General' CHECK (length(section) BETWEEN 1 AND 60),
    icon TEXT NOT NULL DEFAULT 'description' CHECK (length(icon) <= 80),  -- Iconify "set:name" or a Material Symbols name
    tags JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tags) = 'array'),
    related JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related) = 'array'),  -- other topic slugs
    cover_image TEXT CHECK (cover_image IS NULL OR cover_image ~ '^https://'),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    sort INTEGER NOT NULL DEFAULT 0,             -- order in the sidebar (sections keep the order of their first topic)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.doc_pages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    topic_id UUID NOT NULL REFERENCES public.doc_topics (id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 60),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 300),
    body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 200000),  -- Markdown (see DOCS.md)
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    sort INTEGER NOT NULL DEFAULT 0,             -- order inside the topic; the first page is the overview
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (topic_id, slug)
);
CREATE INDEX IF NOT EXISTS doc_pages_topic_sort_idx ON public.doc_pages (topic_id, sort);

-- Keep updated_at current (the same function as section 10, repeated so this section stands alone).
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS doc_topics_touch_updated_at ON public.doc_topics;
CREATE TRIGGER doc_topics_touch_updated_at BEFORE UPDATE ON public.doc_topics
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS doc_pages_touch_updated_at ON public.doc_pages;
CREATE TRIGGER doc_pages_touch_updated_at BEFORE UPDATE ON public.doc_pages
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.doc_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doc_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to published doc topics" ON public.doc_topics;
CREATE POLICY "Allow public read access to published doc topics" ON public.doc_topics
FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Allow public read access to published doc pages" ON public.doc_pages;
CREATE POLICY "Allow public read access to published doc pages" ON public.doc_pages
FOR SELECT USING (
    status = 'published'
    AND EXISTS (SELECT 1 FROM public.doc_topics t WHERE t.id = topic_id AND t.status = 'published')
);

DROP POLICY IF EXISTS "Admins manage doc topics" ON public.doc_topics;
CREATE POLICY "Admins manage doc topics" ON public.doc_topics
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage doc pages" ON public.doc_pages;
CREATE POLICY "Admins manage doc pages" ON public.doc_pages
FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- 14. SIZE LIMITS ON PUBLIC WRITES
-- Anyone holding the public anon key can insert contact messages and chat logs
-- (the policies in sections 2 and 3), bypassing the server's rate limits and checks.
-- These limits stop a single row from being megabytes of junk. They sit above what
-- the site itself sends (server/api/contact.post.ts, server/api/chat.post.ts), so
-- normal use never hits them. NOT VALID: existing rows are left alone, new ones checked.
-- Safe to run again.
-- =====================================================================
ALTER TABLE public.contact_submissions DROP CONSTRAINT IF EXISTS contact_submissions_size_limits;
ALTER TABLE public.contact_submissions ADD CONSTRAINT contact_submissions_size_limits CHECK (
    length(name) <= 200
    AND length(email) <= 320
    AND length(message) <= 6000
    AND (type IS NULL OR length(type) <= 120)
    AND (status IS NULL OR length(status) <= 20)
) NOT VALID;

ALTER TABLE public.chat_logs DROP CONSTRAINT IF EXISTS chat_logs_size_limits;
ALTER TABLE public.chat_logs ADD CONSTRAINT chat_logs_size_limits CHECK (
    length(user_prompt) <= 2000
    AND length(bot_response) <= 8000
    AND (session_id IS NULL OR length(session_id) <= 64)
) NOT VALID;
