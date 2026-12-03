import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPortfolioByUsername } from '@/lib/queries/portfolio'
import { THEME_REGISTRY, isThemeUnderRepair } from '@/lib/themes'
import { UnderRepair } from '@/components/UnderRepair'
import { splitLines, truncate } from '@/lib/utils'

// Deduplicate the lookup between generateMetadata and the page render
const getPortfolio = cache(getPortfolioByUsername)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>
}): Promise<Metadata> {
  const { username } = await params
  const portfolio = await getPortfolio(username)
  if (!portfolio) return {}

  const name = portfolio.user.fullName ?? portfolio.user.username
  // The headline can hold several rotating lines; the first is the main role
  const role = splitLines(portfolio.hero?.headline)[0]
  const title = role ? `${name} — ${role}` : name

  const summary = portfolio.hero?.subheadline ?? portfolio.hero?.bio ?? null
  const description = summary ? truncate(summary.replace(/\s+/g, ' ').trim(), 160) : undefined
  const image = portfolio.hero?.avatarUrl ?? portfolio.user.avatarUrl ?? undefined

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'profile',
      images: image ? [image] : undefined,
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: image ? [image] : undefined,
    },
  }
}

export default async function UsernamePage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const portfolio = await getPortfolio(username)

  if (!portfolio) notFound()

  if (isThemeUnderRepair(portfolio.theme.slug)) return <UnderRepair themeName={portfolio.theme.name} />

  const ThemeComponent = THEME_REGISTRY[portfolio.theme.slug]

  if (!ThemeComponent) notFound()

  return <ThemeComponent portfolio={portfolio} />
}
