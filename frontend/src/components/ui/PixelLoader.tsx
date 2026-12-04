import { cn } from '@/lib/utils'

/**
 * Loading state: three pixel blocks that step in sequence (static under reduced motion)
 * and a label. Announced politely; replaces bare "Memuat…" text.
 */
export function PixelLoader({ label = 'Memuat…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center gap-3 py-2 font-body font-semibold text-label text-pixel-muted', className)}>
      <span aria-hidden className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <i key={i} className="block w-2.5 h-2.5 bg-pixel-gold motion-safe:animate-pixel-blink" style={{ animationDelay: `${i * 0.25}s` }} />
        ))}
      </span>
      {label}
    </div>
  )
}
