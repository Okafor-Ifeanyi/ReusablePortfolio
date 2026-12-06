'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/db'

async function requirePortfolioId() {
  const { userId } = await auth()
  if (!userId) redirect('/login')

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { portfolio: { select: { id: true } } },
  })

  if (!user?.portfolio) redirect('/dashboard')
  return user.portfolio.id
}

export async function upsertHero(formData: FormData) {
  const portfolioId = await requirePortfolioId()

  const yearsRaw = formData.get('yearsExperience') as string

  // Rotating titles arrive as one field per row; stored newline-separated in
  // `headline`, which the theme splits back into the list it cycles through.
  const titles = formData
    .getAll('headlineTitle')
    .map((v) => String(v).replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const headline = titles.length > 0 ? titles.join('\n') : ((formData.get('headline') as string) ?? '').trim()
  if (!headline) throw new Error('Add at least one title')

  const data = {
    headline,
    subheadline: (formData.get('subheadline') as string) || null,
    tagline: ((formData.get('tagline') as string) ?? '').trim() || null,
    bio: (formData.get('bio') as string) || null,
    avatarUrl: (formData.get('avatarUrl') as string) || null,
    location: (formData.get('location') as string) || null,
    openToWork: formData.get('openToWork') === 'on',
    ctaLabel: (formData.get('ctaLabel') as string) || null,
    ctaUrl: (formData.get('ctaUrl') as string) || null,
    cvUrl: (formData.get('cvUrl') as string) || null,
    yearsExperience: yearsRaw ? parseInt(yearsRaw, 10) : null,
  }

  await prisma.hero.upsert({
    where: { portfolioId },
    create: { portfolioId, ...data },
    update: data,
  })

  revalidatePath('/dashboard/hero')
  revalidatePath('/[username]', 'page')
}
