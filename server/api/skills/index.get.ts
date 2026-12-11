import { SKILL_SORTS, type SkillSort } from '#shared/skills'

/**
 * GET /api/skills -> listed, published skills (no body), featured first.
 *   ?q=nuxt dark mode     every word must match (title, tags, category, description, body)
 *   ?category=web-design  category slug
 *   ?tag=design-system    tag slug
 *   ?installable=1        only skills in the GitHub repository (CLI-installable)
 *   ?sort=featured|popular|updated|name   (default featured; with ?q, featured keeps relevance)
 *   ?page=2&pageSize=12   one page; the total is in X-Total-Count and next/prev in Link
 * The body is always an array of SkillSummary.
 */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const int = (v: unknown, min: number, max: number) => {
    const n = Number(str(v, 10))
    return Number.isInteger(n) && n >= min && n <= max ? n : null
  }
  const sortParam = str(query.sort, 20)
  const sort: SkillSort = (SKILL_SORTS as readonly string[]).includes(sortParam) ? (sortParam as SkillSort) : 'featured'

  const registry = await loadRegistry(event)
  const results = sortSkills(
    searchSkills(registry.skills.filter(s => s.listed), {
      q: str(query.q),
      category: str(query.category, 64),
      tag: str(query.tag, 64),
      installable: ['1', 'true'].includes(str(query.installable, 5)),
    }),
    sort,
  )

  setHeader(event, 'cache-control', 'public, max-age=60')
  setHeader(event, 'access-control-expose-headers', 'X-Total-Count, Link')
  setHeader(event, 'x-total-count', String(results.length))

  const page = int(query.page, 1, 10_000)
  if (page === null) return results.map(s => s.summary)

  const pageSize = int(query.pageSize, 1, 100) ?? 12
  const pages = Math.max(1, Math.ceil(results.length / pageSize))
  const url = getRequestURL(event)
  const link = (p: number, rel: string) => {
    const u = new URL(url)
    u.searchParams.set('page', String(p))
    u.searchParams.set('pageSize', String(pageSize))
    return `<${u.pathname}${u.search}>; rel="${rel}"`
  }
  const links = [link(1, 'first'), link(pages, 'last')]
  if (page > 1) links.push(link(Math.min(page - 1, pages), 'prev'))
  if (page < pages) links.push(link(page + 1, 'next'))
  setHeader(event, 'link', links.join(', '))
  return results.slice((page - 1) * pageSize, page * pageSize).map(s => s.summary)
})
