/** POST /api/auth/logout -> end this browser's session. */
export default defineEventHandler(async (event) => {
  await endSession(event)
  return { ok: true }
})
