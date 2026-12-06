'use client'

import { useRef, useState } from 'react'
import { signMediaUpload } from '@/lib/actions/upload'
import { isVideoUrl, videoPoster } from '@/lib/media'

const MAX_ITEMS = 12
const MAX_IMAGE_MB = 10
const MAX_VIDEO_MB = 100

type Pending = { id: string; name: string; progress: number }

/** Uploads one file straight to Cloudinary with a server-made signature. */
function uploadFile(file: File, onProgress: (pct: number) => void): Promise<string> {
  return signMediaUpload().then(
    (sig) =>
      new Promise<string>((resolve, reject) => {
        if ('error' in sig) return reject(new Error(sig.error))
        const body = new FormData()
        body.append('file', file)
        body.append('api_key', sig.apiKey)
        body.append('timestamp', String(sig.timestamp))
        body.append('signature', sig.signature)
        body.append('folder', sig.folder)

        const xhr = new XMLHttpRequest()
        xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`)
        xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100))
        xhr.onload = () => {
          try {
            const res = JSON.parse(xhr.responseText)
            if (xhr.status >= 200 && xhr.status < 300 && res.secure_url) resolve(res.secure_url as string)
            else reject(new Error(res?.error?.message ?? 'Upload failed'))
          } catch {
            reject(new Error('Upload failed'))
          }
        }
        xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
        xhr.send(body)
      })
  )
}

/**
 * Preview media for a project: several images and/or videos, in order.
 * The first image is used as the cover; the portfolio slides through the rest.
 */
export function MediaUpload({ name, defaultValue = [] }: { name: string; defaultValue?: string[] }) {
  const [items, setItems] = useState<string[]>(defaultValue)
  const [pending, setPending] = useState<Pending[]>([])
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function addFiles(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    const room = MAX_ITEMS - items.length - pending.length
    const list = Array.from(files).slice(0, Math.max(0, room))
    if (files.length > list.length) setError(`Up to ${MAX_ITEMS} items per project.`)

    for (const file of list) {
      const video = file.type.startsWith('video/')
      if (!video && !file.type.startsWith('image/')) {
        setError(`${file.name}: only images and videos`)
        continue
      }
      const maxMb = video ? MAX_VIDEO_MB : MAX_IMAGE_MB
      if (file.size > maxMb * 1024 * 1024) {
        setError(`${file.name}: ${video ? 'videos' : 'images'} must be under ${maxMb}MB`)
        continue
      }
      const id = `${Date.now()}-${Math.random()}`
      setPending((p) => [...p, { id, name: file.name, progress: 0 }])
      uploadFile(file, (progress) => setPending((p) => p.map((x) => (x.id === id ? { ...x, progress } : x))))
        .then((url) => setItems((cur) => [...cur, url]))
        .catch((e: Error) => setError(`${file.name}: ${e.message}`))
        .finally(() => setPending((p) => p.filter((x) => x.id !== id)))
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  function move(i: number, dir: -1 | 1) {
    setItems((cur) => {
      const j = i + dir
      if (j < 0 || j >= cur.length) return cur
      const next = [...cur]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }

  const remove = (i: number) => setItems((cur) => cur.filter((_, k) => k !== i))
  const busy = pending.length > 0
  // Mirrors coverFromMedia: the first image is the cover (a video's still if there are no images)
  const coverIdx = Math.max(0, items.findIndex((u) => !isVideoUrl(u)))

  return (
    <div className="flex flex-col gap-2">
      {items.map((url) => (
        <input key={url} type="hidden" name={name} value={url} />
      ))}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {items.map((url, i) => {
          const video = isVideoUrl(url)
          return (
            <div key={url} className="group relative aspect-video rounded-lg border border-gray-200 bg-gray-50 overflow-hidden">
              {video ? (
                <video src={url} poster={videoPoster(url) ?? undefined} muted playsInline preload="metadata" className="w-full h-full object-cover" />
              ) : (
                <img src={url} alt="" className="w-full h-full object-cover" />
              )}
              <span className="absolute top-1 left-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-black/60 text-white">
                {i === coverIdx ? 'Cover' : i + 1}
                {video ? ' · Video' : ''}
              </span>
              <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
                <span className="flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier" className="w-6 h-6 rounded bg-white/90 text-xs disabled:opacity-30">
                    ←
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move later" className="w-6 h-6 rounded bg-white/90 text-xs disabled:opacity-30">
                    →
                  </button>
                </span>
                <button type="button" onClick={() => remove(i)} aria-label="Remove" className="w-6 h-6 rounded bg-white/90 text-xs text-red-500">
                  ✕
                </button>
              </div>
            </div>
          )
        })}

        {pending.map((p) => (
          <div key={p.id} className="relative aspect-video rounded-lg border border-dashed border-gray-300 bg-gray-50 flex flex-col items-center justify-center gap-1 p-2">
            <span className="text-xs text-gray-500 truncate max-w-full">{p.name}</span>
            <span className="w-3/4 h-1 rounded bg-gray-200 overflow-hidden">
              <span className="block h-full bg-gray-700 transition-[width]" style={{ width: `${p.progress}%` }} />
            </span>
          </div>
        ))}

        {items.length + pending.length < MAX_ITEMS && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="aspect-video rounded-lg border border-dashed border-gray-300 hover:border-gray-500 text-sm text-gray-500 flex flex-col items-center justify-center gap-0.5 transition-colors"
          >
            <span className="text-lg leading-none">+</span>
            Add images or video
          </button>
        )}
      </div>

      <p className="text-xs text-gray-400">
        The first image is the cover. With more than one item the preview slides through them; videos play muted on a loop.
        Images up to {MAX_IMAGE_MB}MB, videos up to {MAX_VIDEO_MB}MB.
      </p>
      {busy && <p className="text-xs text-gray-500">Uploading… save after it finishes.</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}

      <input ref={fileRef} type="file" accept="image/*,video/*" multiple onChange={(e) => addFiles(e.target.files)} className="hidden" />
    </div>
  )
}
