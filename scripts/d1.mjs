// Helpers for the scripts that write to the site's Cloudflare resources (D1 "panha", KV "MEDIA").
// They run the project's own wrangler (node_modules) with --config wrangler.jsonc, so a generated
// config a build tool may leave in .wrangler/deploy is never picked up instead.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const DATABASE = 'panha'
export const MEDIA_BINDING = 'MEDIA'

/** The project's own wrangler (a devDependency), so its version matches wrangler.jsonc. */
const wranglerBin = () => {
  const bin = join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
  if (!existsSync(bin)) {
    console.error('wrangler is not installed. Run npm install first.')
    process.exit(1)
  }
  return bin
}

/** Run wrangler (no shell, so values in args are passed as they are). Exits on failure. */
export const wrangler = (args, { quiet = false } = {}) => {
  const result = spawnSync(process.execPath, [wranglerBin(), ...args, '--config', 'wrangler.jsonc'], {
    cwd: ROOT,
    stdio: quiet ? ['inherit', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  })
  if (result.status !== 0) {
    if (quiet) process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}`)
    console.error(`\nwrangler ${args.slice(0, 3).join(' ')} failed (exit ${result.status ?? result.signal}).`)
    process.exit(1)
  }
  return result.stdout ?? ''
}

/** --local (the dev server's .wrangler/state) or --remote (production); production by default. */
export const target = argv => (argv.includes('--local') ? '--local' : '--remote')

/** A value as an SQLite literal. */
export const sqlLiteral = (value) => {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL'
  if (typeof value === 'bigint') return String(value)
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return `'${text.replace(/'/g, "''")}'`
}
