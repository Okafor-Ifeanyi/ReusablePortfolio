import { redirect } from 'next/navigation'
import { THEME_REGISTRY, isThemeUnderRepair } from '@/lib/themes'
import { UnderRepair } from '@/components/UnderRepair'

export default async function ThemePreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const ThemeComponent = THEME_REGISTRY[slug]

  // Unknown theme: show the theme gallery instead of a 404
  if (!ThemeComponent) redirect('/themes')
  if (isThemeUnderRepair(slug)) return <UnderRepair themeName={slug[0].toUpperCase() + slug.slice(1)} />

  return <ThemeComponent />
}
