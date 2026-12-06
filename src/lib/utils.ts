export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.slice(0, length).trimEnd() + '...'
}

/** Splits a multi-line field into trimmed, non-empty lines. */
export function splitLines(text: string | null | undefined): string[] {
  if (!text) return []
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
}

/**
 * Paragraphs for a bio. Lines typed on their own in the dashboard are kept as
 * they are. A bio written as one long line is broken into short paragraphs of
 * up to `perPara` sentences, so it never renders as a single wall of text.
 */
export function toParagraphs(text: string | null | undefined, perPara = 2): string[] {
  const lines = splitLines(text)
  if (lines.length !== 1) return lines
  // A sentence ends at . ! or ? followed by a space and a capital letter or digit
  // (so "Node.js" or "e.g. this" don't split).
  const sentences = lines[0].split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean)
  if (sentences.length <= perPara) return lines
  const paras: string[] = []
  for (let i = 0; i < sentences.length; i += perPara) {
    paras.push(sentences.slice(i, i + perPara).join(' '))
  }
  return paras
}

const MONTHS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
]

/**
 * Pulls a sortable start date out of a free-text duration such as
 * "Mar 2024 - Mar 2026", "March 2024 – Present" or "2024".
 * Returns null when there's nothing parseable to sort on.
 */
export function durationStartTime(duration: string | null | undefined): number | null {
  if (!duration) return null

  // Everything before the range separator is the start
  const start = duration.split(/\s*(?:[–—-]|\bto\b)\s*/i)[0]?.trim()
  if (!start) return null

  const match = start.match(/^(?:([A-Za-z]{3,9})\.?\s+)?(\d{4})$/)
  if (!match) return null

  const [, monthName, year] = match
  const month = monthName ? MONTHS.indexOf(monthName.slice(0, 3).toLowerCase()) : 0
  if (month < 0) return null

  return Date.UTC(Number(year), month, 1)
}

/**
 * Orders projects for display: featured projects first, then newest-first
 * along their timeline. Entries with no parseable duration keep their existing
 * relative order and sit at the end (within their featured group), so a
 * project that simply hasn't been dated yet doesn't jump to the front.
 */
export function sortByTimeline<T extends { duration: string | null; featured?: boolean }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index, time: durationStartTime(item.duration) }))
    .sort((a, b) => {
      const featured = Number(!!b.item.featured) - Number(!!a.item.featured)
      if (featured !== 0) return featured
      if (a.time === null && b.time === null) return a.index - b.index
      if (a.time === null) return 1
      if (b.time === null) return -1
      return b.time - a.time || a.index - b.index
    })
    .map(({ item }) => item)
}

/**
 * Orders experience entries newest-first: current roles on top, then by
 * start date (latest first), with the later end date breaking ties.
 */
export function sortExperiencesNewestFirst<
  T extends { startDate: Date; endDate: Date | null; isCurrent: boolean }
>(items: T[]): T[] {
  const end = (e: T) => (e.isCurrent || !e.endDate ? Infinity : e.endDate.getTime())
  return [...items].sort((a, b) => {
    const current = Number(b.isCurrent) - Number(a.isCurrent)
    if (current !== 0) return current
    return b.startDate.getTime() - a.startDate.getTime() || end(b) - end(a)
  })
}

/**
 * Turns a Cloudinary URL into one that downloads rather than opens in a tab.
 * The HTML `download` attribute is ignored cross-origin, so the browser needs
 * Cloudinary to send `Content-Disposition: attachment` — which `fl_attachment`
 * does. Non-Cloudinary URLs (a user-pasted link) are returned untouched.
 */
export function toDownloadUrl(url: string): string {
  if (!url.includes('res.cloudinary.com') || url.includes('/fl_attachment')) return url
  return url.replace('/upload/', '/upload/fl_attachment/')
}

/** Leading list marker the user may have typed themselves: "- ", "• ", "1. ", "2) " */
const LIST_MARKER = /^\s*(?:[-*•·–—]\s*|\d+[.)]\s+)/

/**
 * Splits a free-text field (one point per line) into bullet points,
 * stripping any list markers the user typed so we don't render them twice.
 */
export function toBulletPoints(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARKER, '').trim())
    .filter(Boolean)
}
