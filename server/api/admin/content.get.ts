/** GET /api/admin/content (admin) -> every saved website section: [{ key, value, updated_at }]. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'cache-control', 'no-store')
  try {
    const rows = await allRows<{ key: string; value: string; updated_at: string }>(useDB(event), 'SELECT key, value, updated_at FROM site_content')
    return rows.map(r => ({ key: r.key, value: parseJson(r.value, {}), updated_at: r.updated_at }))
  } catch (e) {
    return failWithDb(e)
  }
})
