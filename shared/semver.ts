/*
 * Semantic versions ("1.4.2", "2.0.0-beta.1"): check, compare and sort them. Shared by the
 * registry (changelogs, "update available") and the panha-skills CLI (update).
 */

export const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

export const isSemver = (v: string) => SEMVER.test(v.trim())

/** Negative when a < b, 0 when equal, positive when a > b. Invalid versions sort first. */
export const compareVersions = (a: string, b: string): number => {
  const ma = a.trim().replace(/^v/i, '').match(SEMVER)
  const mb = b.trim().replace(/^v/i, '').match(SEMVER)
  if (!ma || !mb) return Number(!!ma) - Number(!!mb)
  for (let i = 1; i <= 3; i++) {
    const d = Number(ma[i]) - Number(mb[i])
    if (d) return d
  }
  // A pre-release (1.0.0-beta) comes before its release (1.0.0).
  const pa = ma[4]
  const pb = mb[4]
  if (!pa || !pb) return Number(!pa) - Number(!pb)
  const xa = pa.split('.')
  const xb = pb.split('.')
  for (let i = 0; i < Math.max(xa.length, xb.length); i++) {
    const sa = xa[i]
    const sb = xb[i]
    if (sa === undefined || sb === undefined) return sa === undefined ? -1 : 1
    const na = /^\d+$/.test(sa)
    const nb = /^\d+$/.test(sb)
    if (na && nb) {
      const d = Number(sa) - Number(sb)
      if (d) return d
    } else if (na !== nb) {
      return na ? -1 : 1
    } else if (sa !== sb) {
      return sa < sb ? -1 : 1
    }
  }
  return 0
}

/** True when `latest` is a newer version than `installed`. */
export const isNewer = (latest: string, installed: string) => compareVersions(latest, installed) > 0
