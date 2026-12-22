/** PUT /api/skills/categories/<id> (admin) -> rename a category or change its description or order. */
export default defineEventHandler(async (event) => {
  const { db } = await requireSkillAdmin(event)
  const id = idParam(event, 'id')
  const row = await readCategoryInput(event)
  const saved = await firstRow(
    db,
    'UPDATE skill_categories SET name = ?, slug = ?, description = ?, sort_order = ? WHERE id = ? RETURNING *',
    row.name, row.slug, row.description, row.sort_order, id,
  ).catch(e => failWith(e, 'A category with this name already exists.'))
  if (!saved) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That category no longer exists.' })
  invalidateRegistry()
  return toAdminCategory(saved)
})
