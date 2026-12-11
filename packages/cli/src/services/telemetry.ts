import { SKILLS_SITE_ORIGIN } from '#shared/registry'
import { VERSION } from '../version'
import type { RegistrySource } from './github'

/*
 * Anonymous install counts for the skills site ("1.2k installs"). One small POST after a
 * successful `add`, containing only: the skill names, the agent ids and the CLI version.
 * No paths, user names, machine ids or IP addresses are stored.
 *
 * Off when any of these is set: DO_NOT_TRACK=1, PANHA_SKILLS_TELEMETRY=0 (or false/off),
 * the --no-telemetry flag, a CI environment, or a custom --repo.
 */

export const telemetryEnabled = (source: RegistrySource, flag: boolean, env = process.env) => {
  if (!flag || !source.official) return false
  if (env.DO_NOT_TRACK && env.DO_NOT_TRACK !== '0') return false
  if (/^(0|false|off|no)$/i.test(env.PANHA_SKILLS_TELEMETRY ?? '')) return false
  if (env.CI) return false
  return true
}

export const reportInstall = async (skills: string[], agents: string[], opts: { enabled: boolean; env?: NodeJS.ProcessEnv }) => {
  if (!opts.enabled || !skills.length) return
  const origin = (opts.env ?? process.env).PANHA_SKILLS_API?.replace(/\/+$/, '') || SKILLS_SITE_ORIGIN
  try {
    await fetch(`${origin}/api/telemetry/install`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': `panha-skills/${VERSION}` },
      body: JSON.stringify({ skills: skills.slice(0, 20), agents: agents.slice(0, 10), cli: VERSION }),
      signal: AbortSignal.timeout(1500),
    })
  } catch {
    // Never let counting get in the way of the install.
  }
}
