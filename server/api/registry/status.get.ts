import type { RegistryStatus } from '#shared/skills'

/** GET /api/registry/status (admin) -> the GitHub connection, repository problems and every skill's source. */
export default defineEventHandler(async (event): Promise<RegistryStatus> => {
  const { client } = await requireSkillAdmin(event)
  const settings = githubSettings(event)
  const [registry, curationRes] = await Promise.all([
    loadRegistry(event),
    client.from('skill_curation').select('slug, featured, hidden'),
  ])
  const curation = new Map(((curationRes.error ? [] : curationRes.data) ?? []).map((c: any) => [c.slug as string, { featured: c.featured ?? null, hidden: !!c.hidden }]))
  const snap = repoSnapshotStatus()
  const gh = registry.github

  setHeader(event, 'cache-control', 'no-store')
  return {
    github: settings
      ? {
          repo: settings.repo,
          branch: settings.branch,
          tokenConfigured: !!settings.token,
          webhookConfigured: !!settings.webhookSecret,
          commit: gh?.commit ?? snap.commit,
          fetchedAt: snap.fetchedAt,
          checkedAt: snap.checkedAt,
          error: snap.error,
          rateLimit: snap.rateLimit,
          indexGeneratedAt: gh?.index?.generatedAt || null,
          issues: gh?.issues ?? [],
          unindexed: gh?.unindexed ?? [],
        }
      : null,
    databaseReady: registry.databaseReady,
    skills: registry.skills.map(s => ({
      slug: s.summary.slug,
      title: s.summary.title,
      version: s.summary.version,
      source: s.summary.source,
      listed: s.listed,
      featured: s.summary.featured,
      curation: curation.get(s.summary.slug) ?? null,
      installs: s.summary.installs,
      files: s.files.length,
      repoUrl: s.summary.repoUrl,
    })),
  }
})
