/** GET /api/skills/<id>/versions (admin) -> the skill's saved versions, newest first. */
export default defineEventHandler(async (event) => {
  const { client } = await requireSkillAdmin(event)
  const id = idParam(event)
  const { data, error } = await client
    .from('skill_versions')
    .select('*')
    .eq('skill_id', id)
    .order('created_at', { ascending: false })
  if (error) failWith(error)
  setHeader(event, 'cache-control', 'no-store')
  return (data ?? []).map(toAdminVersion)
})
