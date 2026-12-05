import type { H3Event } from 'h3'
import { LOCALES, localeFromHost, originForLocale, type Locale } from '#shared/locale'

/** Language, host and the origin of every language version for this request. */
export const getSiteLocale = (event: H3Event) => {
  const host = getRequestHost(event, { xForwardedHost: true })
  const protocol = getRequestProtocol(event, { xForwardedProto: true }) + ':'
  const siteUrl = useRuntimeConfig(event).public.siteUrl as string | undefined
  const locale = localeFromHost(host)
  const origins = Object.fromEntries(
    LOCALES.map(loc => [loc, originForLocale(loc, { host, protocol }, siteUrl || undefined)])
  ) as Record<Locale, string>
  return { locale, origin: origins[locale], origins }
}
