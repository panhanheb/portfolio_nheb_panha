/**
 * GET /api/docs/bundled: the docs in content/docs, as written (Markdown). /admin -> Docs uses it
 * to import them into the database. Public: it's the same text the site shows.
 */
export default defineEventHandler(async () => {
  const { topics, issues } = await readBundledDocs()
  return { topics, issues }
})
