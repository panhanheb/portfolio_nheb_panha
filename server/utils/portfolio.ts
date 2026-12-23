import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import { FALLBACK_BLOG_POSTS, FALLBACK_PROJECTS } from '~/composables/useSupabase'
import {
  DEFAULT_CONTENT,
  DEFAULT_CONTENT_KM,
  DEFAULT_EXPERIENCES,
  clone,
  localizeSection,
  mergeSection,
  pickTranslatable,
  type SiteContent,
  type SiteSection,
  type Experience
} from '#shared/siteContent'

/**
 * Live portfolio knowledge for the chatbot (server/utils/chatKnowledge.ts), llms.txt and
 * structured data. Pulled from the same Supabase tables the website and /admin use, so
 * whatever you edit in the dashboard is what the bot knows (cached for a minute).
 */

export interface PortfolioProject { id?: string; title: string; category: string; description: string; tags: string[]; demo_url?: string; github_url?: string; image?: string }
export interface PortfolioPost {
  id?: string
  title: string
  category: string
  summary: string
  slug: string
  author: string
  published_at?: string
  tags: string[]
  cover_image?: string
}
export interface PortfolioResearch { title: string; category: string; summary: string; authors: string; venue: string; year: string; status: string; link?: string }

export interface PortfolioResearch {
  title: string
  category: string
  summary: string
  authors: string
  venue: string
  year: string
  status: string
  link?: string
}

export interface PortfolioContext {
  /** English (base) content */
  content: SiteContent
  /** The same content with the Khmer translations laid over it, as km.<domain> shows it */
  contentKm: SiteContent
  experiences: Experience[]
  projects: PortfolioProject[]
  posts: PortfolioPost[]
  research: PortfolioResearch[]
}

/** An http(s) link, or undefined (the projects table defaults github_url to "#"). */
const link = (v: unknown): string | undefined =>
  typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim()) ? v.trim() : undefined

const fallbackProjects = (): PortfolioProject[] => FALLBACK_PROJECTS.map(p => ({
  id: p.id,
  title: p.title,
  category: p.category,
  description: p.description,
  tags: p.tags.map(t => t.name),
  demo_url: link(p.demo_url),
  github_url: link(p.github_url),
  image: p.logo,
}))

const fallbackPosts = (): PortfolioPost[] => FALLBACK_BLOG_POSTS.map(p => ({
  id: p.id,
  title: p.title,
  category: p.category,
  summary: p.summary,
  slug: p.slug,
  author: p.author,
  published_at: p.published_at,
  tags: p.tags,
  cover_image: p.cover_image,
}))

type KmContent = { [K in SiteSection]?: Partial<SiteContent[K]> }

/** English content with the Khmer text laid over it, the same way the site does (useSiteContent). */
const localizeAll = (en: SiteContent, km: KmContent): SiteContent => {
  const out = { ...en } as SiteContent
  for (const key of Object.keys(out) as SiteSection[]) {
    if (km[key]) (out as any)[key] = localizeSection(key, en[key], km[key] as any)
  }
  return out
}

const CACHE_MS = 60_000
// The promise is cached, so messages arriving together share one set of Supabase requests.
let cache: { at: number; data: Promise<PortfolioContext> } | null = null

export const getPortfolioContext = (event: H3Event): Promise<PortfolioContext> => {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data
  const data = loadPortfolio(event)
  cache = { at: Date.now(), data }
  data.catch(() => { if (cache?.data === data) cache = null })
  return data
}

const loadPortfolio = async (event: H3Event): Promise<PortfolioContext> => {
  const content = clone(DEFAULT_CONTENT)
  const km: KmContent = clone(DEFAULT_CONTENT_KM)
  const ctx: PortfolioContext = {
    content,
    contentKm: content,
    experiences: clone(DEFAULT_EXPERIENCES),
    projects: fallbackProjects(),
    posts: fallbackPosts(),
    research: []
  }

  const config = useRuntimeConfig(event)
  const url = config.public.supabaseUrl as string
  const key = config.public.supabaseAnonKey as string // public read access is enough

  if (url?.startsWith('http') && key) {
    try {
      const supabase = createClient(url, key, { auth: { persistSession: false } })
      const [rows, exp, projects, posts, research] = await Promise.all([
        supabase.from('site_content').select('key, value'),
        supabase.from('experiences').select('*').order('sort_order', { ascending: true }),
        supabase.from('projects').select('id, title, category, description, tags, demo_url, github_url, logo, featured'),
        supabase.from('blog_posts').select('id, title, category, summary, slug, author, published_at, tags, cover_image').order('published_at', { ascending: false }).limit(50),
        supabase.from('research').select('title, category, summary, authors, venue, year, status, link, featured').order('sort_order', { ascending: true })
      ])

      // "about" is the English section, "about:km" its Khmer text.
      for (const row of rows.data ?? []) {
        const [section, lang] = String(row.key).split(':') as [SiteSection, string | undefined]
        if (!(section in ctx.content)) continue
        if (lang === 'km') (km as any)[section] = { ...(km[section] ?? {}), ...pickTranslatable(section, row.value) }
        else if (!lang) (ctx.content as any)[section] = mergeSection(section, row.value)
      }
      if (exp.data?.length) {
        ctx.experiences = exp.data.map((e: any) => ({
          ...e,
          highlights: Array.isArray(e.highlights) ? e.highlights : [],
          tech_stack: Array.isArray(e.tech_stack) ? e.tech_stack : []
        }))
      }
      if (projects.data?.length) {
        ctx.projects = projects.data
          .filter((p: any) => p.featured !== false)
          .map((p: any) => ({
            id: String(p.id ?? ''),
            title: p.title,
            category: p.category,
            description: p.description,
            demo_url: link(p.demo_url),
            github_url: link(p.github_url),
            image: p.logo || undefined,
            tags: (Array.isArray(p.tags) ? p.tags : []).map((t: any) => (typeof t === 'string' ? t : t?.name)).filter(Boolean)
          }))
      }
      if (posts.data?.length) {
        ctx.posts = posts.data.map((p: any) => ({
          id: String(p.id ?? ''),
          title: String(p.title ?? ''),
          category: String(p.category ?? ''),
          summary: String(p.summary ?? ''),
          slug: String(p.slug ?? ''),
          author: String(p.author || DEFAULT_CONTENT.profile.name),
          published_at: typeof p.published_at === 'string' ? p.published_at : undefined,
          tags: Array.isArray(p.tags) ? p.tags.filter((tag: unknown): tag is string => typeof tag === 'string') : [],
          cover_image: typeof p.cover_image === 'string' ? p.cover_image : undefined,
        }))
      }
      if (research.data?.length) {
        ctx.research = research.data
          .filter((r: any) => r.featured !== false)
          .map((r: any) => ({ title: r.title, category: r.category || '', summary: r.summary || '', authors: r.authors || '', venue: r.venue || '', year: r.year || '', status: r.status || '', link: r.link || undefined }))
      }
    } catch (err: any) {
      console.warn('Chatbot: could not load portfolio from Supabase, using defaults:', err?.message || err)
    }
  }

  ctx.contentKm = localizeAll(ctx.content, km)
  return ctx
}
