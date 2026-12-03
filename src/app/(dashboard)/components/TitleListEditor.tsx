'use client'

import { useRef, useState } from 'react'

const input = 'flex-1 min-w-0 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent'
const iconBtn = 'shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent'

/**
 * Editable list of titles. Each row is submitted as its own `name` field, so the
 * server action reads them with formData.getAll(name). Enter adds a row below,
 * Backspace on an empty row removes it, and pasting several lines splits them.
 */
export function TitleListEditor({
  name,
  defaultValue,
  placeholder = 'e.g. Fullstack Engineer',
}: {
  name: string
  defaultValue: string[]
  placeholder?: string
}) {
  const [titles, setTitles] = useState<string[]>(defaultValue.length ? defaultValue : [''])
  const refs = useRef<(HTMLInputElement | null)[]>([])

  const focus = (i: number) => requestAnimationFrame(() => refs.current[i]?.focus())

  const update = (i: number, value: string) =>
    setTitles((t) => t.map((v, j) => (j === i ? value : v)))

  const insertAfter = (i: number, values: string[] = ['']) => {
    setTitles((t) => [...t.slice(0, i + 1), ...values, ...t.slice(i + 1)])
    focus(i + values.length)
  }

  const remove = (i: number) => {
    setTitles((t) => (t.length === 1 ? [''] : t.filter((_, j) => j !== i)))
    focus(Math.max(0, i - 1))
  }

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= titles.length) return
    setTitles((t) => {
      const next = [...t]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
    focus(j)
  }

  return (
    <div className="flex flex-col gap-2">
      {titles.map((title, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="shrink-0 w-6 text-right text-xs text-gray-400 tabular-nums">{i + 1}.</span>
          <input
            ref={(el) => { refs.current[i] = el }}
            name={name}
            value={title}
            required={i === 0}
            placeholder={i === 0 ? placeholder : 'Another title'}
            className={input}
            onChange={(e) => update(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); insertAfter(i) }
              if (e.key === 'Backspace' && title === '' && titles.length > 1) { e.preventDefault(); remove(i) }
            }}
            onPaste={(e) => {
              const lines = e.clipboardData.getData('text').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
              if (lines.length < 2) return
              e.preventDefault()
              update(i, lines[0])
              insertAfter(i, lines.slice(1))
            }}
          />
          <button type="button" aria-label="Move up" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
          <button type="button" aria-label="Move down" className={iconBtn} disabled={i === titles.length - 1} onClick={() => move(i, 1)}>↓</button>
          <button type="button" aria-label="Remove title" className={iconBtn} onClick={() => remove(i)}>✕</button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => insertAfter(titles.length - 1)}
        className="self-start ml-7 text-sm text-gray-700 hover:text-gray-900 underline underline-offset-4"
      >
        + Add title
      </button>
    </div>
  )
}
