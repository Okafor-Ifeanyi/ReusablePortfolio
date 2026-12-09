/** Kinds of CV file the dashboard accepts. */
export type CvType = { ext: 'pdf' | 'docx' | 'doc' | 'bin'; mime: string }

const PDF: CvType = { ext: 'pdf', mime: 'application/pdf' }
const DOCX: CvType = {
  ext: 'docx',
  mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}
const DOC: CvType = { ext: 'doc', mime: 'application/msword' }
const UNKNOWN: CvType = { ext: 'bin', mime: 'application/octet-stream' }

/**
 * Works out what a stored CV really is. The file's own first bytes win, since
 * older uploads have no extension in their URL; the URL's extension is the
 * fallback.
 */
export function sniffDocumentType(bytes: Uint8Array, url: string): CvType {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b)
  if (starts(0x25, 0x50, 0x44, 0x46)) return PDF // %PDF
  if (starts(0x50, 0x4b, 0x03, 0x04)) return DOCX // zip container
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) return DOC // OLE2 container

  const ext = url.split('?')[0].split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return PDF
  if (ext === 'docx') return DOCX
  if (ext === 'doc') return DOC
  return UNKNOWN
}

/** "Jane Doe" + pdf → "Jane-Doe-CV.pdf" (ASCII only, safe in a header). */
export function cvFileName(fullName: string | null, ext: string): string {
  const base = (fullName ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base ? `${base}-` : ''}CV.${ext}`
}

/** The same-origin link the "Download CV" button points at. */
export function cvHref(username: string): string {
  return `/api/cv/${encodeURIComponent(username)}`
}
