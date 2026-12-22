/**
 * GET /api/skills/manage (admin) -> every skill in any status with download counts, the
 * categories, the known tags, and which of the repo's agent/*.md files are imported yet.
 */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  let skills: any[], categories: any[], tags: any[], counts: any[]
  try {
    ;[skills = [], categories = [], tags = [], counts = []] = (await db.batch([
      sql(db, 'SELECT * FROM skills ORDER BY updated_at DESC'),
      sql(db, 'SELECT * FROM skill_categories ORDER BY sort_order, name'),
      sql(db, 'SELECT name FROM skill_tags ORDER BY name'),
      sql(db, 'SELECT skill_id, count(*) AS downloads FROM skill_downloads GROUP BY skill_id'),
    ])).map(r => r.results ?? [])
  } catch (e) {
    return failWith(e)
  }

  const downloads = new Map<string, number>(counts.map(c => [c.skill_id as string, Number(c.downloads)]))
  const perCategory = new Map<string, number>()
  for (const s of skills) if (s.category_id) perCategory.set(s.category_id, (perCategory.get(s.category_id) ?? 0) + 1)
  const slugs = new Set(skills.map(s => s.slug as string))

  setHeader(event, 'cache-control', 'no-store')
  return {
    skills: skills.map(s => toAdminSkill(s, downloads.get(s.id) ?? 0)),
    categories: categories.map(c => toAdminCategory(c, perCategory.get(c.id) ?? 0)),
    tags: tags.map(t => t.name as string),
    bundled: (await readBundledSkills()).map(b => ({ slug: b.slug, title: b.title, imported: slugs.has(b.slug) })),
  }
})
