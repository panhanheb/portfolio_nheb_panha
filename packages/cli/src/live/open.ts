import { spawn } from 'node:child_process'

/*
 * Open the live view in the default browser. Only the live view's own address is ever opened,
 * and no shell is involved: the URL goes to the system's opener as one argument.
 * BROWSER=none (the usual convention) turns this off; the URL is printed either way.
 */

const LIVE_URL = /^http:\/\/127\.0\.0\.1:\d{1,5}\/[0-9a-f]{32}\/$/

export const openBrowser = (url: string, env: Record<string, string | undefined> = process.env): boolean => {
  if (!LIVE_URL.test(url)) return false
  if (env.BROWSER?.trim().toLowerCase() === 'none') return false
  const [command, args]: [string, string[]] =
    process.platform === 'win32' ? ['explorer.exe', [url]]
      : process.platform === 'darwin' ? ['open', [url]]
        : ['xdg-open', [url]]
  try {
    const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true })
    child.on('error', () => {})
    child.unref()
    return true
  } catch {
    return false
  }
}
