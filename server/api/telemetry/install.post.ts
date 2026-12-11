import { AGENT_IDS } from '#shared/agents'
import { SKILL_SLUG_PATTERN } from '#shared/skillFormat'

/**
 * POST /api/telemetry/install -> the panha-skills CLI reports an install, anonymously:
 *   { "skills": ["flutter-development"], "agents": ["claude-code"], "cli": "1.0.0" }
 * No IP, path, machine or user data is stored: only the slug, the agent ids and the time
 * (supabase_schema.sql: skill_installs). Only skills in the official GitHub repository count.
 * Users opt out with DO_NOT_TRACK=1 or PANHA_SKILLS_TELEMETRY=0 (see packages/cli/README.md).
 */
export default defineEventHandler(async (event) => {
  if (Number(getRequestHeader(event, 'content-length') || 0) > 4096) throw createError({ statusCode: 413, statusMessage: 'Payload too large' })
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const slugs = Array.isArray(body.skills) ? body.skills.filter((s): s is string => typeof s === 'string') : []
  const agents = Array.isArray(body.agents) ? body.agents.filter((a): a is string => typeof a === 'string' && AGENT_IDS.includes(a)) : []
  if (!slugs.length || slugs.length > 20 || slugs.some(s => !SKILL_SLUG_PATTERN.test(s) || s.length > 64)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Send 1-20 skill names.' })
  }

  const registry = await loadRegistry(event)
  let counted = 0
  for (const slug of new Set(slugs)) {
    const skill = registry.skills.find(s => s.summary.slug === slug && s.summary.installable)
    if (!skill) continue
    await recordInstall(event, skill, 'cli', [...new Set(agents)].slice(0, 10))
    counted++
  }
  setResponseStatus(event, 202)
  return { counted }
})
