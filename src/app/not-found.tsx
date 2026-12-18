import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { isAppHost } from '@/lib/hosts'

/**
 * Last-resort fallback for any URL nothing else handles. On the Folio app it
 * goes straight to the home page, so no link ends on a 404 screen. On a
 * portfolio's own domain "/" may be the page that failed, so redirecting
 * there could loop; show a simple page with a way home instead.
 */
export default async function NotFound() {
  const host = (await headers()).get('host') ?? ''
  if (isAppHost(host)) redirect('/')

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#07070F] px-6">
      <div className="max-w-md text-center flex flex-col items-center gap-4">
        <h1 className="text-white text-2xl font-semibold">This page has moved</h1>
        <p className="text-white/50 text-sm leading-relaxed">
          The link you followed doesn&apos;t point anywhere on this site any more.
        </p>
        <Link href="/" className="text-white/70 hover:text-white text-sm underline underline-offset-4">
          Go to the home page
        </Link>
      </div>
    </main>
  )
}
