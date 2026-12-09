import { NextResponse, type NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { cvFileName, sniffDocumentType } from '@/lib/cv'

/**
 * Serves a portfolio owner's CV as a proper document.
 *
 * CVs are stored on Cloudinary as `raw` files. Older uploads were saved with
 * no file extension, so Cloudinary hands them out as
 * `application/octet-stream` named e.g. "axny3cetbmtlxg7pzrx5": the browser
 * saves a file with no `.pdf` and the visitor's computer can't open it.
 * This route fetches the stored file, works out what it really is from its
 * first bytes, and returns it with the right Content-Type and a readable
 * filename ("Jane-Doe-CV.pdf"), shown in the browser's PDF viewer.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params

  const user = await prisma.user.findUnique({
    where: { username },
    select: { fullName: true, portfolio: { select: { hero: { select: { cvUrl: true } } } } },
  })

  const cvUrl = user?.portfolio?.hero?.cvUrl
  if (!cvUrl) return new NextResponse('No CV uploaded.', { status: 404 })

  // Only proxy files from this app's own Cloudinary account. Any other link
  // (one the owner pasted themselves) is simply redirected to.
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const ownPrefix = cloudName ? `https://res.cloudinary.com/${cloudName}/` : null
  if (!ownPrefix || !cvUrl.startsWith(ownPrefix)) {
    return NextResponse.redirect(cvUrl)
  }

  const upstream = await fetch(cvUrl.replace('/upload/fl_attachment/', '/upload/'), {
    next: { revalidate: 300 },
  })
  if (!upstream.ok) return new NextResponse('CV not available.', { status: 502 })

  const bytes = new Uint8Array(await upstream.arrayBuffer())
  const type = sniffDocumentType(bytes, cvUrl)
  const fileName = cvFileName(user?.fullName ?? null, type.ext)

  return new NextResponse(bytes, {
    headers: {
      'Content-Type': type.mime,
      'Content-Length': String(bytes.byteLength),
      // PDFs open in the browser's viewer; Word files can't be shown inline,
      // so they download. Both carry a real name and extension.
      'Content-Disposition': `${type.ext === 'pdf' ? 'inline' : 'attachment'}; filename="${fileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400',
    },
  })
}
