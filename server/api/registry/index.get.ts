import { CLI_PACKAGE } from '#shared/registry'

/**
 * GET /api/registry -> the public registry as JSON, for other tools: every listed skill with
 * its version, category, tags, source, install command and popularity. CORS is open
 * (nuxt.config.ts routeRules). The CLI itself reads GitHub directly and doesn't need this.
 */
export default defineEventHandler(async (event) => {
  const registry = await loadRegistry(event)
  setHeader(event, 'cache-control', 'public, max-age=300')
  return {
    name: 'Nheb Panha Skills',
    repository: registry.github ? { repo: registry.github.repo, branch: registry.github.branch, commit: registry.github.commit } : null,
    cli: CLI_PACKAGE,
    generatedAt: new Date().toISOString(),
    categories: registry.categories,
    skills: registry.skills
      .filter(s => s.listed)
      .map(({ summary: s }) => ({
        name: s.slug,
        title: s.title,
        description: s.description,
        version: s.version,
        author: s.author,
        category: s.category,
        tags: s.tags,
        source: s.source,
        installable: s.installable,
        install: s.installable ? `npx ${CLI_PACKAGE} add ${s.slug}` : null,
        repoUrl: s.repoUrl,
        updatedAt: s.updatedAt,
        installs: s.installs,
        favorites: s.favorites,
      })),
  }
})
