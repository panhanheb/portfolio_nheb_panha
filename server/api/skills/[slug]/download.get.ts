/**
 * GET /api/skills/<slug>/download -> the SKILL.md file as a download (Download button, install
 * command). Each request counts as one download of a published skill.
 */
export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const skill = await findSkill(event, slug)
  if (!skill) throw createError({ statusCode: 404, statusMessage: 'Skill not found' })

  await recordDownload(event, slug)
  setHeader(event, 'cache-control', 'no-store')
  setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
  setHeader(event, 'content-disposition', 'attachment; filename="SKILL.md"')
  return skill.file
})
