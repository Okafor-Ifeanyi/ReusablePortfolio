export const BASE_DOMAIN = process.env.NEXT_PUBLIC_BASE_DOMAIN ?? 'ifeanyiokafor.com'

// Subdomains that belong to the app itself — never treated as portfolio slugs
export const APP_SUBDOMAINS = new Set(['folio', 'www', 'app', 'api'])

/**
 * True when the request came in on the Folio app itself (folio.ifeanyiokafor.com,
 * the bare domain, localhost, Vercel preview URLs), false when it came in on a
 * portfolio's own subdomain or custom domain (which the proxy rewrites to /{username}).
 */
export function isAppHost(host: string): boolean {
  const name = host.split(':')[0].toLowerCase()
  if (name === BASE_DOMAIN || name === 'localhost' || name === '127.0.0.1') return true
  if (name.endsWith('.vercel.app')) return true
  const sub = name.endsWith(`.${BASE_DOMAIN}`) ? name.slice(0, -(BASE_DOMAIN.length + 1)) : null
  return sub !== null && APP_SUBDOMAINS.has(sub)
}
