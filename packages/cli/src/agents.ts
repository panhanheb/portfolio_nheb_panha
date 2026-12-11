import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { AGENTS, agentDirSegments, findAgent, type AgentDefinition, type AgentScope } from '#shared/agents'
import { CliError } from './ui'

/*
 * Agent adapters on this machine: which agents are set up, and the absolute skills folder for
 * each (shared/agents.ts has the table). Supporting a new agent = one entry in that table.
 */

export interface Env {
  cwd: string
  home: string
  env: Record<string, string | undefined>
}

export const currentEnv = (): Env => ({ cwd: process.cwd(), home: homedir(), env: process.env })

/** Absolute skills folder of `agent` for `scope`. */
export const agentSkillsDir = (agent: AgentDefinition, scope: AgentScope, env: Env) => resolve(join(...agentDirSegments(agent, scope, env)))

/**
 * Agents that look set up: their config folder exists in the home folder (or its environment
 * variable is set), or their skills folder already exists in this project.
 */
export const detectAgents = (env: Env, scope: AgentScope): AgentDefinition[] =>
  AGENTS.filter(agent => {
    if (agent.id === 'universal') return false
    if (agent.detect.env?.some(name => env.env[name]?.trim())) return true
    if (agent.detect.home.some(p => existsSync(join(env.home, ...p.split('/'))))) return true
    if (scope === 'global') return existsSync(dirname(agentSkillsDir(agent, 'global', env)))
    return existsSync(agentSkillsDir(agent, 'project', env))
  })

/** --agent values ("claude-code,cursor", "all") to agents; unknown ids are an error. */
export const parseAgentFlag = (values: string[]): AgentDefinition[] => {
  if (values.some(v => v.toLowerCase() === 'all')) return [...AGENTS]
  const out: AgentDefinition[] = []
  for (const value of values) {
    const agent = findAgent(value)
    if (!agent) {
      throw new CliError(`Unknown agent "${value}".`, 2, `Supported: ${AGENTS.map(a => a.id).join(', ')} (or "all"). Run \`npx panha-skills agents\`.`)
    }
    if (!out.includes(agent)) out.push(agent)
  }
  return out
}
