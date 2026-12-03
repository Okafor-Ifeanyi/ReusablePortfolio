'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { isThemeUnderRepair } from '@/lib/themeStatus'

export async function selectTheme(themeSlug: string) {
  if (isThemeUnderRepair(themeSlug)) throw new Error('This theme is under repair. Please pick another one.')

  const { userId } = await auth()
  if (!userId) redirect('/login')

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true, username: true },
  })
  if (!user) redirect('/login')

  const theme = await prisma.theme.upsert({
    where: { slug: themeSlug },
    create: {
      slug: themeSlug,
      name: themeSlug === 'bio' ? 'BIO' : 'Lota',
      tier: 'free',
      isPublished: true,
    },
    update: {},
  })

  await prisma.portfolio.upsert({
    where: { userId: user.id },
    create: { userId: user.id, themeId: theme.id, slug: user.username },
    update: { themeId: theme.id },
  })

  redirect('/onboarding/done')
}
