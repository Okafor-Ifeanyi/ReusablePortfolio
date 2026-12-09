'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { cloudinary } from '@/lib/cloudinary'

export async function uploadImage(
  formData: FormData,
  folder: 'avatars' | 'projects' | 'covers' = 'projects'
): Promise<{ url: string | null; error?: string }> {
  const { userId } = await auth()
  if (!userId) redirect('/login')

  const file = formData.get('file') as File | null
  if (!file || file.size === 0) return { url: null, error: 'No file provided' }

  const maxMb = 10
  if (file.size > maxMb * 1024 * 1024) {
    return { url: null, error: `File must be under ${maxMb}MB` }
  }

  const bytes = await file.arrayBuffer()
  const base64 = Buffer.from(bytes).toString('base64')
  const dataUri = `data:${file.type};base64,${base64}`

  try {
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: `portfolio/${folder}`,
      transformation: [{ quality: 'auto', fetch_format: 'auto' }],
    })
    return { url: result.secure_url }
  } catch (err) {
    console.error('Cloudinary image upload failed:', err)
    return { url: null, error: 'Upload failed. Please try again.' }
  }
}

const CV_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

const CV_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
}

/** "Jane Doe CV.pdf" → "Jane-Doe-CV-k3x9a2.pdf" (unique, always ends in the real extension). */
function documentPublicId(fileName: string, mime: string): string {
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'cv'
  const suffix = Math.random().toString(36).slice(2, 8)
  return `${base}-${suffix}.${CV_EXT[mime]}`
}

/**
 * Uploads a CV/résumé. Documents go up as `raw` rather than through the image
 * pipeline, so the file is served back byte-for-byte instead of being
 * transcoded — a PDF uploaded as an image comes back as a flattened picture.
 */
export async function uploadDocument(
  formData: FormData
): Promise<{ url: string | null; name?: string; error?: string }> {
  const { userId } = await auth()
  if (!userId) redirect('/login')

  const file = formData.get('file') as File | null
  if (!file || file.size === 0) return { url: null, error: 'No file provided' }

  if (!CV_TYPES.includes(file.type)) {
    return { url: null, error: 'Must be a PDF or Word document' }
  }

  const maxMb = 10
  if (file.size > maxMb * 1024 * 1024) {
    return { url: null, error: `File must be under ${maxMb}MB` }
  }

  const bytes = await file.arrayBuffer()
  const base64 = Buffer.from(bytes).toString('base64')
  const dataUri = `data:${file.type};base64,${base64}`

  try {
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'portfolio/documents',
      resource_type: 'raw',
      // Raw files keep their extension only if it's part of the public id.
      // A data URI has no filename, so without this the file was stored as
      // e.g. "axny3cetbmtlxg7pzrx5" and served as an unnamed octet-stream.
      public_id: documentPublicId(file.name, file.type),
    })
    return { url: result.secure_url, name: file.name }
  } catch (err) {
    console.error('Cloudinary document upload failed:', err)
    return { url: null, error: 'Upload failed. Please try again.' }
  }
}

/**
 * Signs a direct browser → Cloudinary upload for project preview media.
 *
 * Videos are far bigger than a server action body may be (Vercel caps request
 * bodies at ~4.5MB), so the file goes straight from the browser to Cloudinary
 * and only the signature comes from here. `resource_type` is chosen by the
 * client endpoint (`/auto/upload`), so one signature covers images and videos.
 */
export async function signMediaUpload(): Promise<
  | { cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string }
  | { error: string }
> {
  const { userId } = await auth()
  if (!userId) redirect('/login')

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) return { error: 'Uploads are not configured' }

  const timestamp = Math.round(Date.now() / 1000)
  const folder = 'portfolio/media'
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, apiSecret)
  return { cloudName, apiKey, timestamp, signature, folder }
}
