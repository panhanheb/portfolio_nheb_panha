/**
 * POST /api/admin/db/<table> (admin) -> save a row: insert when the body has no id, otherwise
 * update that row. Returns the saved row. Unknown columns are ignored; id, created_at and
 * updated_at are filled in by the server.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { name, table } = adminTableParam(event)
  if (table.countOnly) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: `Use the ${name} API instead.` })
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const id = typeof body.id === 'string' && body.id ? body.id : null
  const fields = adminRowIn(table, body)
  const db = useDB(event)

  try {
    let existing: Record<string, unknown> | null = null
    if (id) {
      existing = await firstRow(db, `SELECT * FROM ${name} WHERE id = ?`, id)
      if (!existing) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'That item no longer exists. Reload and try again.' })
    }
    const problems = table.validate?.({ ...(existing ? adminRowOut(table, existing) : {}), ...fields }) ?? []
    if (problems.length) throw createError({ statusCode: 422, statusMessage: 'Invalid', message: problems[0], data: { code: 'invalid', issues: problems } })

    let saved: Record<string, unknown> | null
    if (existing) {
      if (table.updatedAt) fields.updated_at = nowIso()
      const cols = Object.keys(fields)
      saved = cols.length
        ? await firstRow(db, `UPDATE ${name} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? RETURNING *`, ...cols.map(c => fields[c]), id)
        : existing
    } else {
      const row = { id: newId(), ...fields }
      const cols = Object.keys(row)
      saved = await firstRow(db, `INSERT INTO ${name} (${cols.join(', ')}) VALUES (${placeholders(cols.length)}) RETURNING *`, ...cols.map(c => row[c as keyof typeof row]))
    }
    table.changed?.()
    return adminRowOut(table, saved ?? {})
  } catch (e) {
    return failWithDb(e, table.duplicate)
  }
})
