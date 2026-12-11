/**
 * POST /api/github/webhook -> GitHub "push" webhook of the skills repository. Verifies the
 * X-Hub-Signature-256 HMAC with NUXT_GITHUB_WEBHOOK_SECRET, then downloads the new snapshot
 * so the site shows the change at once (other server instances catch up within a minute).
 *
 * Set it up in the repository: Settings -> Webhooks -> Add webhook
 *   Payload URL   https://skill.<domain>/api/github/webhook
 *   Content type  application/json
 *   Secret        the same value as NUXT_GITHUB_WEBHOOK_SECRET
 *   Events        Just the push event
 */
const MAX_BODY = 5 * 1024 * 1024

export default defineEventHandler(async (event) => {
  const settings = githubSettings(event)
  if (!settings?.webhookSecret) throw createError({ statusCode: 404, statusMessage: 'Not found' })

  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BODY) {
    throw createError({ statusCode: 413, statusMessage: 'Payload too large' })
  }
  const raw = await readRawBody(event, false)
  if (!raw || raw.byteLength > MAX_BODY) throw createError({ statusCode: 400, statusMessage: 'Bad request' })
  const body = raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer)

  const valid = await verifyWebhookSignature(settings.webhookSecret, body, getRequestHeader(event, 'x-hub-signature-256'))
  if (!valid) throw createError({ statusCode: 401, statusMessage: 'Invalid signature' })

  const kind = getRequestHeader(event, 'x-github-event')
  if (kind === 'ping') return { ok: true, message: 'pong' }
  if (kind !== 'push') {
    setResponseStatus(event, 202)
    return { ok: true, ignored: `event "${kind}"` }
  }

  let payload: { ref?: string; repository?: { full_name?: string } }
  try {
    payload = JSON.parse(new TextDecoder().decode(body))
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'The payload is not JSON.' })
  }
  const sameRepo = payload.repository?.full_name?.toLowerCase() === settings.repo.toLowerCase()
  if (!sameRepo || payload.ref !== `refs/heads/${settings.branch}`) {
    setResponseStatus(event, 202)
    return { ok: true, ignored: 'another repository or branch' }
  }

  const snapshot = await loadRepoSnapshot(event, { force: true, wait: true })
  invalidateRegistry()
  return { ok: true, commit: snapshot?.commit ?? null }
})
