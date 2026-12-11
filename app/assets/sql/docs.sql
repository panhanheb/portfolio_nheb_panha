-- =====================================================================
-- 13. DOCS (doc.<domain>, /admin -> Docs; see content/docs/README.md)
-- A topic (Flutter, Laravel, ...) sits in a sidebar section and holds
-- ordered pages; its first page is the overview. Anyone can read
-- published topics and the published pages of published topics; only
-- admins can write. Until a page is published here, the docs site serves
-- the repo's content/docs. After running this, open /admin -> Docs and
-- use "Import bundled docs" to copy them in.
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
    body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 200000),  -- Markdown (see content/docs/README.md)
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
