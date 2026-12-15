import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { isAppHost } from '@/lib/hosts'

/**
 * Catch-all for any path inside a portfolio that has no page of its own
 * (e.g. ifeanyi.ifeanyiokafor.com/about, or an old link to a removed page).
 * Instead of a 404, send the visitor to the portfolio's home page:
 * "/" on the portfolio's own (sub)domain, "/{username}" on the Folio app.
 * Unknown usernames are then handled by the home page itself.
 */
export default async function PortfolioFallback({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const host = (await headers()).get('host') ?? ''
  redirect(isAppHost(host) ? `/${username}` : '/')
}
