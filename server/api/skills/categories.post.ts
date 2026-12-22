/** POST /api/skills/categories (admin) -> create a category. */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  const row = await readCategoryInput(event)
  const saved = await firstRow(
    db,
    'INSERT INTO skill_categories (id, name, slug, description, sort_order) VALUES (?, ?, ?, ?, ?) RETURNING *',
    newId(), row.name, row.slug, row.description, row.sort_order,
  ).catch(e => failWith(e, 'A category with this name already exists.'))
  invalidateRegistry()
  setResponseStatus(event, 201)
  return toAdminCategory(saved)
})
