import { AGENTS } from '#shared/agents'
import { agentSkillsDir, detectAgents } from '../agents'
import { c, log, table } from '../ui'
import type { CommandContext } from './shared'

/*
 * npx panha-skills agents [--json]
 *
 * The agents panha-skills can install for, where each one reads skills (in this project and
 * globally) on this machine, and which ones look set up.
 */

export const agentsCommand = async (ctx: CommandContext): Promise<number> => {
  const detected = new Set([...detectAgents(ctx.env, 'project'), ...detectAgents(ctx.env, 'global')])
  const rows = AGENTS.map(agent => ({
    id: agent.id,
    name: agent.name,
    detected: detected.has(agent),
    project: agentSkillsDir(agent, 'project', ctx.env),
    global: agentSkillsDir(agent, 'global', ctx.env),
    alsoReads: agent.alsoReads ?? [],
    docs: agent.docs,
  }))

  if (ctx.flags.json) {
    log.plain(JSON.stringify(rows, null, 2))
    return 0
  }

  log.plain(table([
    [c.dim('Agent'), c.dim('--agent'), c.dim('Project folder'), c.dim('Global folder'), ''],
    ...rows.map(r => [
      c.bold(r.name),
      r.id,
      AGENTS.find(a => a.id === r.id)!.projectDir,
      r.global,
      r.detected ? c.green('detected') : '',
    ]),
  ]))
  log.plain()
  log.plain(c.dim('Pick agents with --agent claude-code,cursor (or --agent all). "universal" is .agents/skills, read by several agents.'))
  return 0
}
