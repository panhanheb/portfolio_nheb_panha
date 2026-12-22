/**
 * GET /api/admin/db/<table> (admin) -> rows of a dashboard table (server/utils/adminTables.ts).
 *   ?order=col.desc,col2.asc   sort (default: the table's order, descending)
 *   ?cols=a,b                  only these columns
 *   ?eq=col:value              filter (repeatable)
 *   ?count=1                   { count } instead of rows
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { name, table } = adminTableParam(event)
  const query = getQuery(event)
  const db = useDB(event)
  const { where, values } = adminFilters(table, query.eq)
  setHeader(event, 'cache-control', 'no-store')

  try {
    if (query.count) {
      const row = await firstRow<{ n: number }>(db, `SELECT count(*) AS n FROM ${name} ${where}`, ...values)
      return { count: Number(row?.n ?? 0) }
    }
    if (table.countOnly) throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: `Use the ${name} API instead.` })
    const rows = await allRows(db, `SELECT ${adminColumns(table, query.cols)} FROM ${name} ${where} ${adminOrder(table, query.order)} LIMIT 2000`, ...values)
    return rows.map(r => adminRowOut(table, r))
  } catch (e) {
    return failWithDb(e)
  }
})
