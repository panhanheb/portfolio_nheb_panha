import { computed } from 'vue'
import { apiErrorMessage, useAuth } from '~/composables/useAuth'

export type AdminTable = 'projects' | 'blog_posts' | 'contact_submissions' | 'chat_logs' | 'chat_replies' | 'experiences' | 'research' | 'skills' | 'doc_topics' | 'doc_pages'

/** A failed admin API call: the server's message, its HTTP status and error code when it sent one. */
export class AdminApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message)
  }
}

const call = async <T>(url: string, options: Parameters<typeof $fetch>[1] = {}): Promise<T> => {
  try {
    return (await $fetch(url, options as any)) as T
  } catch (e: any) {
    throw new AdminApiError(apiErrorMessage(e), e?.statusCode ?? e?.status ?? 0, e?.data?.data?.code)
  }
}

/**
 * Admin dashboard helpers: sign-in plus simple CRUD on the dashboard's tables, through the
 * Worker's admin API (server/api/admin). Every call is checked on the server against the
 * signed-in session and admin_users, so hiding the page is not the security.
 */
export const useAdmin = () => {
  const auth = useAuth()

  /** Signed in with any account (password or GitHub). */
  const session = computed(() => {
    const email = auth.admin.value?.email ?? auth.user.value?.email ?? auth.user.value?.login
    return auth.admin.value || auth.user.value ? { user: { email: email ?? '' } } : null
  })
  const isAdmin = computed(() => !!auth.admin.value)

  const init = () => auth.init()

  const signIn = async (email: string, password: string) => {
    try {
      await auth.signInWithPassword(email, password)
    } catch (e: any) {
      throw new AdminApiError(apiErrorMessage(e), e?.statusCode ?? 0)
    }
  }

  /** Replace the signed-in admin's password (the old one is never readable, only replaceable). */
  const changePassword = async (newPassword: string) => {
    if (newPassword.length < 8) throw new Error('Use at least 8 characters.')
    try {
      await auth.changePassword(newPassword)
    } catch (e: any) {
      throw new AdminApiError(apiErrorMessage(e), e?.statusCode ?? 0)
    }
  }

  /* ---------------------------------- CRUD --------------------------------- */

  const list = <T>(table: AdminTable, orderBy = 'created_at'): Promise<T[]> =>
    call<T[]>(`/api/admin/db/${table}`, { query: { order: `${orderBy}.desc` } })

  /** Insert when there is no id, otherwise update that row. Returns the saved row. */
  const save = <T = Record<string, any>>(table: AdminTable, row: Record<string, any>) =>
    call<T>(`/api/admin/db/${table}`, { method: 'POST', body: row })

  const update = <T = Record<string, any>>(table: AdminTable, id: string, patch: Record<string, any>) =>
    call<T>(`/api/admin/db/${table}/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch })

  const remove = (table: AdminTable, id: string) =>
    call<{ deleted: string }>(`/api/admin/db/${table}/${encodeURIComponent(id)}`, { method: 'DELETE' })

  /** Delete every row where column = value (e.g. a whole chat conversation). */
  const removeWhere = (table: AdminTable, column: string, value: string) =>
    call<{ deleted: number }>(`/api/admin/db/${table}`, { method: 'DELETE', query: { eq: `${column}:${value}` } })

  const count = async (table: AdminTable, filter?: { column: string; value: string }) =>
    (await call<{ count: number }>(`/api/admin/db/${table}`, { query: { count: 1, ...(filter ? { eq: `${filter.column}:${filter.value}` } : {}) } })).count

  /**
   * Upload an image and return its public URL (/media/...).
   * folder: e.g. 'blog', 'blog/content', 'projects'.
   */
  const uploadImage = async (file: File, folder = 'uploads'): Promise<string> => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
    if (!allowed.includes(file.type)) throw new Error('Please choose a PNG, JPG, WebP, GIF or AVIF image.')
    if (file.size > 5 * 1024 * 1024) throw new Error(`That image is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`)
    const form = new FormData()
    form.append('folder', folder)
    form.append('file', file)
    return (await call<{ url: string }>('/api/admin/upload', { method: 'POST', body: form })).url
  }

  /** Website sections (site_content): read all saved sections, or save one. */
  const getContent = () => call<{ key: string; value: any; updated_at: string }[]>('/api/admin/content')
  const saveContent = (key: string, value: unknown) => call('/api/admin/content', { method: 'PUT', body: { key, value } })

  return {
    session,
    isAdmin,
    ready: auth.ready,
    githubEnabled: auth.githubEnabled,
    init,
    signIn,
    signInWithGitHub: auth.signInWithGitHub,
    signOut: auth.signOut,
    changePassword,
    getContent,
    saveContent,
    uploadImage,
    list,
    save,
    update,
    remove,
    removeWhere,
    count,
  }
}
