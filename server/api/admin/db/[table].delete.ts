/**
 * DELETE /api/admin/db/<table>?eq=col:value (admin) -> delete every row matching the filter
 * (e.g. a whole chat conversation by session_id). A filter is required.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { name, table } = adminTableParam(event)
  if (table.countOnly) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: `Use the ${name} API instead.` })
  const { where, values } = adminFilters(table, getQuery(event).eq)
  if (!where) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Say which rows to delete (?eq=column:value).' })
  try {
    const deleted = await runSql(useDB(event), `DELETE FROM ${name} ${where}`, ...values)
    table.changed?.()
    return { deleted }
  } catch (e) {
    return failWithDb(e)
  }
})
