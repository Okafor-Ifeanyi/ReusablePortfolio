import Link from 'next/link'

/** Shown in place of a theme that is temporarily switched off. */
export function UnderRepair({ themeName }: { themeName: string }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#07070F] px-6">
      <div className="max-w-md text-center flex flex-col items-center gap-4">
        <RepairBadge />
        <h1 className="text-white text-2xl font-semibold">The {themeName} theme is under repair</h1>
        <p className="text-white/50 text-sm leading-relaxed">
          We&apos;re reworking this theme and it&apos;s offline for now. Please check back soon.
        </p>
        <Link href="/" className="text-white/70 hover:text-white text-sm underline underline-offset-4">
          Back to Folio
        </Link>
      </div>
    </main>
  )
}

export function RepairBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-amber-500 ${className}`}
    >
      <span aria-hidden>🛠</span> Under repair
    </span>
  )
}
