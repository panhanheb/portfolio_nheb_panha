/** POST /api/registry/refresh (admin) -> download the GitHub repository again now and rebuild the registry. */
export default defineEventHandler(async (event) => {
  await requireSkillAdmin(event)
  const snapshot = await loadRepoSnapshot(event, { force: true, wait: true })
  invalidateRegistry()
  const status = repoSnapshotStatus()
  if (!snapshot && status.error) throw createError({ statusCode: 502, statusMessage: 'GitHub error', message: status.error })
  return { commit: snapshot?.commit ?? null, fetchedAt: status.fetchedAt, error: status.error }
})
