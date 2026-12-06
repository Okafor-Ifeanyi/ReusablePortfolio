/** Helpers for project preview media (Cloudinary image and video URLs). */

const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i

export function isVideoUrl(url: string): boolean {
  return url.includes('/video/upload/') || VIDEO_EXT.test(url)
}

/**
 * A still frame for a video: Cloudinary renders frame 0 as a JPG when the
 * extension is swapped. Non-Cloudinary videos have no poster.
 */
export function videoPoster(url: string): string | null {
  if (!url.includes('res.cloudinary.com') || !url.includes('/video/upload/')) return null
  return url.replace('/video/upload/', '/video/upload/so_0/').replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg')
}

/** The still image that represents a media list: first image, else first video's poster. */
export function coverFromMedia(media: string[]): string | null {
  const image = media.find((m) => !isVideoUrl(m))
  if (image) return image
  for (const m of media) {
    const poster = videoPoster(m)
    if (poster) return poster
  }
  return null
}

/** Slides for a project: its media list, or the legacy single cover. */
export function projectMedia(p: { mediaUrls?: string[] | null; coverImageUrl?: string | null }): string[] {
  if (p.mediaUrls && p.mediaUrls.length > 0) return p.mediaUrls
  return p.coverImageUrl ? [p.coverImageUrl] : []
}
