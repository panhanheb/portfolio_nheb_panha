/** DELETE /api/admin/db/<table>/<id> (admin) -> delete one row (a docs topic takes its pages with it). */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { name, table } = adminTableParam(event)
  if (table.countOnly) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: `Use the ${name} API instead.` })
  const id = getRouterParam(event, 'id') ?? ''
  try {
    const deleted = await runSql(useDB(event), `DELETE FROM ${name} WHERE id = ?`, id)
    if (!deleted) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That item no longer exists.' })
    table.changed?.()
    return { deleted: id }
  } catch (e) {
    return failWithDb(e)
  }
})
