/**
 * GET /api/skills/manage (admin) -> every skill in any status with download counts, the
 * categories, the known tags, and which of the repo's agent/*.md files are imported yet.
 */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const [skills, categories, tags, counts] = await Promise.all([
    client.from('skills').select('*').order('updated_at', { ascending: false }),
    client.from('skill_categories').select('*').order('sort_order').order('name'),
    client.from('skill_tags').select('name').order('name'),
    client.rpc('skill_download_counts'),
  ])
  for (const res of [skills, categories, tags, counts]) if (res.error) failWith(res.error)

  const rows = (counts.data ?? []) as { skill_id: string; downloads: number | string }[]
  const downloads = new Map<string, number>(rows.map(c => [c.skill_id, Number(c.downloads)]))
  const perCategory = new Map<string, number>()
  for (const s of skills.data ?? []) if (s.category_id) perCategory.set(s.category_id, (perCategory.get(s.category_id) ?? 0) + 1)
  const slugs = new Set((skills.data ?? []).map((s: any) => s.slug as string))

  setHeader(event, 'cache-control', 'no-store')
  return {
    skills: (skills.data ?? []).map((s: any) => toAdminSkill(s, downloads.get(s.id) ?? 0)),
    categories: (categories.data ?? []).map((c: any) => toAdminCategory(c, perCategory.get(c.id) ?? 0)),
    tags: (tags.data ?? []).map((t: any) => t.name as string),
    bundled: (await readBundledSkills()).map(b => ({ slug: b.slug, title: b.title, imported: slugs.has(b.slug) })),
  }
})
