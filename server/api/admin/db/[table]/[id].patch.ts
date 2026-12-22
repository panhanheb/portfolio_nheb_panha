/** PATCH /api/admin/db/<table>/<id> (admin) -> change some columns of one row (e.g. status, sort). Returns the row. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { name, table } = adminTableParam(event)
  if (table.countOnly) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: `Use the ${name} API instead.` })
  const id = getRouterParam(event, 'id') ?? ''
  const fields = adminRowIn(table, ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>)
  if (table.updatedAt) fields.updated_at = nowIso()
  const cols = Object.keys(fields)
  if (!cols.length) throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Nothing to change.' })
  try {
    const saved = await firstRow(useDB(event), `UPDATE ${name} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? RETURNING *`, ...cols.map(c => fields[c]), id)
    if (!saved) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That item no longer exists. Reload and try again.' })
    table.changed?.()
    return adminRowOut(table, saved)
  } catch (e) {
    return failWithDb(e, table.duplicate)
  }
})
