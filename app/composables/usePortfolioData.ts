import { FALLBACK_BLOG_POSTS, FALLBACK_PROJECTS, type BlogPost, type ProjectItem } from '#shared/portfolio'

type Source = 'database' | 'fallback'

const parseList = (value: unknown) => (Array.isArray(value) ? value : [])

/**
 * The portfolio's projects and blog posts for the website, from the Worker's API
 * (server/api/site). The built-in lists (shared/portfolio.ts) show until the database has some,
 * or when it can't be reached.
 */
export const usePortfolioData = () => {
  const fetchProjects = async (): Promise<{ projects: ProjectItem[]; source: Source }> => {
    try {
      const data = await $fetch<any[]>('/api/site/projects')
      if (!data?.length) return { projects: FALLBACK_PROJECTS, source: 'fallback' }
      const projects: ProjectItem[] = data
        .filter(item => item.featured !== false)
        .map(item => ({
          id: item.id,
          title: item.title,
          category: item.category,
          description: item.description,
          icon: item.icon || 'devicon:flutter',
          logo: item.logo || FALLBACK_PROJECTS.find(p => p.title === item.title)?.logo,
          link: item.link || '#',
          github_url: item.github_url || undefined,
          demo_url: item.demo_url || undefined,
          status: item.status || undefined,
          metrics: item.metrics || undefined,
          featured: item.featured ?? true,
          tags: parseList(item.tags),
        }))
      return { projects, source: 'database' }
    } catch {
      return { projects: FALLBACK_PROJECTS, source: 'fallback' }
    }
  }

  const fetchBlogPosts = async (): Promise<{ posts: BlogPost[]; source: Source }> => {
    try {
      const data = await $fetch<any[]>('/api/site/posts')
      if (!data?.length) return { posts: FALLBACK_BLOG_POSTS, source: 'fallback' }
      const posts: BlogPost[] = data.map(item => ({
        id: item.id,
        title: item.title,
        slug: item.slug,
        category: item.category,
        summary: item.summary,
        content: item.content,
        read_time: item.read_time || '5 min read',
        published_at: item.published_at || 'Jul 2025',
        author: item.author || 'Nheb Panha',
        tags: parseList(item.tags),
        icon: item.icon || 'devicon:flutter',
        cover_image: item.cover_image || undefined,
      }))
      return { posts, source: 'database' }
    } catch {
      return { posts: FALLBACK_BLOG_POSTS, source: 'fallback' }
    }
  }

  return { fetchProjects, fetchBlogPosts, fallbackProjects: FALLBACK_PROJECTS, fallbackBlogPosts: FALLBACK_BLOG_POSTS }
}
