import type {
  AdminSkill,
  AdminSkillCategory,
  AdminSkillVersion,
  GitHubCommitResult,
  GitHubImportResult,
  GitHubPublishResult,
  RegistryStatus,
  SkillInput,
  SkillsManageResponse,
} from '#shared/skills'
import type { SkillIssue } from '#shared/skillFormat'
import { useSupabase } from '~/composables/useSupabase'

/** An API error with the server's message, plus its code and validation issues when it sent them. */
export class SkillApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly issues: SkillIssue[] = []) {
    super(message)
  }
}

/**
 * Admin calls to the skills registry API (/api/skills/...). Each request carries the signed-in
 * admin's Supabase session token; the server checks it and writes as that user.
 */
export const useSkillAdmin = () => {
  const { getClient } = useSupabase()

  const call = async <T>(url: string, options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {}): Promise<T> => {
    const { data } = (await getClient()?.auth.getSession()) ?? { data: { session: null } }
    const token = data.session?.access_token
    if (!token) throw new SkillApiError('Your session has ended. Sign in again.', 401)
    try {
      return await $fetch<T>(url, { method: options.method ?? 'GET', body: options.body as any, headers: { authorization: `Bearer ${token}` } })
    } catch (e: any) {
      const d = e?.data ?? {}
      throw new SkillApiError(d.message || d.statusMessage || e?.message || 'Something went wrong.', e?.statusCode ?? e?.status ?? 0, d.data?.code, d.data?.issues ?? [])
    }
  }

  return {
    manage: () => call<SkillsManageResponse>('/api/skills/manage'),
    create: (input: SkillInput) => call<AdminSkill>('/api/skills', { method: 'POST', body: input }),
    update: (id: string, input: SkillInput) => call<AdminSkill>(`/api/skills/${id}`, { method: 'PUT', body: input }),
    remove: (id: string) => call<{ deleted: string }>(`/api/skills/${id}`, { method: 'DELETE' }),
    publish: (id: string) => call<AdminSkill>(`/api/skills/${id}/publish`, { method: 'POST' }),
    unpublish: (id: string) => call<AdminSkill>(`/api/skills/${id}/unpublish`, { method: 'POST' }),
    archive: (id: string) => call<AdminSkill>(`/api/skills/${id}/archive`, { method: 'POST' }),
    versions: (id: string) => call<AdminSkillVersion[]>(`/api/skills/${id}/versions`),
    saveCategory: (c: { id?: string; name: string; description: string; sortOrder: number }) =>
      c.id
        ? call<AdminSkillCategory>(`/api/skills/categories/${c.id}`, { method: 'PUT', body: c })
        : call<AdminSkillCategory>('/api/skills/categories', { method: 'POST', body: c }),
    deleteCategory: (id: string) => call<{ deleted: string }>(`/api/skills/categories/${id}`, { method: 'DELETE' }),
    importBundled: (slugs?: string[]) =>
      call<{ imported: { slug: string; status: string }[]; skipped: { slug: string; reason: string }[] }>('/api/skills/import', { method: 'POST', body: { slugs } }),

    /* GitHub registry */
    registryStatus: () => call<RegistryStatus>('/api/registry/status'),
    refreshRegistry: () => call<{ commit: string | null; fetchedAt: string | null; error: string | null }>('/api/registry/refresh', { method: 'POST' }),
    /** featured: null = use the skill's own metadata; hidden: keep it off the public lists. */
    setCuration: (slug: string, curation: { featured: boolean | null; hidden: boolean }) =>
      call<{ slug: string; featured: boolean | null; hidden: boolean }>(`/api/registry/curation/${encodeURIComponent(slug)}`, { method: 'PUT', body: curation }),
    /**
     * Commit a database skill (SKILL.md, its extra files and a CHANGELOG.md entry) to the GitHub
     * repository. dryRun: only report which files would be added, changed or deleted.
     */
    publishToGitHub: (id: string, dryRun = false) =>
      call<GitHubPublishResult>(`/api/skills/${id}/github`, { method: 'POST', body: { dryRun } }),
    /** Copy a GitHub skill (with its text files) into the dashboard to edit; replace overwrites an existing copy. */
    importFromGitHub: (slug: string, replace = false) =>
      call<GitHubImportResult>('/api/skills/import-github', { method: 'POST', body: { slug, replace } }),
    removeFromGitHub: (slug: string) => call<GitHubCommitResult>(`/api/registry/skills/${encodeURIComponent(slug)}`, { method: 'DELETE' }),
  }
}
