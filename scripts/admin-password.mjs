#!/usr/bin/env node
// Add an admin, or set a new password for one, in D1's admin_users (sign-in at /admin).
//
//   npm run admin:password -- you@example.com            production D1 (wrangler login first)
//   npm run admin:password -- you@example.com --local    the dev server's local D1
//
// The password is typed without echo (twice), or read from ADMIN_PASSWORD. It is stored only as
// a PBKDF2-SHA256 hash in the same format as server/utils/auth.ts. Setting it signs that admin
// out of every browser that used the old password.
import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { DATABASE, sqlLiteral, target, wrangler } from './d1.mjs'

/** Cloudflare Workers allow at most 100,000 PBKDF2 iterations (server/utils/auth.ts). */
export const PBKDF2_ITERATIONS = 100_000
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 200

const b64url = buf => Buffer.from(buf).toString('base64url')

/** "pbkdf2-sha256$<iterations>$<salt>$<hash>", base64url, 16-byte salt, 32-byte key. */
export const hashPassword = (password, iterations = PBKDF2_ITERATIONS, salt = randomBytes(16)) =>
  `pbkdf2-sha256$${iterations}$${b64url(salt)}$${b64url(pbkdf2Sync(password, salt, iterations, 32, 'sha256'))}`

export const isAdminEmail = email => /^[^\s@'"\\]+@[^\s@'"\\]+\.[^\s@'"\\]+$/.test(email) && email.length <= 254

/** SQL that adds the admin or replaces their password, and ends their password sessions. */
export const adminPasswordSql = (email, hash) => [
  `INSERT INTO admin_users (email, password_hash) VALUES (${sqlLiteral(email)}, ${sqlLiteral(hash)})`,
  '  ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash;',
  `DELETE FROM sessions WHERE admin_email = ${sqlLiteral(email)};`,
].join(' ')

/** Read a line without showing it (or the first line of piped input). */
const askHidden = prompt => new Promise((resolve) => {
  const stdin = process.stdin
  if (!stdin.isTTY) {
    let data = ''
    stdin.setEncoding('utf8')
    stdin.on('data', (chunk) => { data += chunk })
    stdin.on('end', () => resolve(data.split(/\r?\n/)[0] ?? ''))
    return
  }
  process.stdout.write(prompt)
  let value = ''
  const finish = (exitCode) => {
    stdin.setRawMode(false)
    stdin.pause()
    stdin.off('data', onData)
    process.stdout.write('\n')
    if (exitCode !== undefined) process.exit(exitCode)
    resolve(value)
  }
  const onData = (chunk) => {
    for (const ch of chunk) {
      if (ch === '\r' || ch === '\n') return finish()
      if (ch === '\u0003') return finish(130) // Ctrl+C
      if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1)
      else if (ch >= ' ') value += ch
    }
  }
  stdin.setRawMode(true)
  stdin.setEncoding('utf8')
  stdin.resume()
  stdin.on('data', onData)
})

const main = async () => {
  const args = process.argv.slice(2)
  const email = (args.find(a => !a.startsWith('--')) ?? '').trim().toLowerCase()
  if (!isAdminEmail(email)) {
    console.error('Usage: npm run admin:password -- you@example.com [--local]')
    process.exit(1)
  }

  let password = process.env.ADMIN_PASSWORD ?? ''
  if (!password) {
    password = await askHidden(`New password for ${email}: `)
    if (process.stdin.isTTY && password !== await askHidden('Type it again: ')) {
      console.error("The two passwords don't match. Nothing was changed.")
      process.exit(1)
    }
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    console.error(`Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters. Nothing was changed.`)
    process.exit(1)
  }

  const where = target(args)
  wrangler(['d1', 'execute', DATABASE, where, '--command', adminPasswordSql(email, hashPassword(password))], { quiet: true })
  console.log(`Done. ${email} can sign in at /admin with that password${where === '--local' ? ' (local dev database)' : ''}.`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
