'use client'

import { PixelPanel } from '@/components/ui/PixelPanel'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { cn } from '@/lib/utils'

export function AchievementsList() {
  const a = useAsync(() => gameApi.achievements())
  const items = a.data?.items ?? []
  return (
    <PixelPanel padding="md" className="space-y-3">
      <h2 className="font-body font-semibold text-label-lg text-pixel-text">Pencapaian ({items.filter((i) => i.unlocked).length}/{items.length})</h2>
      {a.loading && !a.data && <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat…</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.id} className={cn('border-2 p-3 flex gap-3', i.unlocked ? 'border-pixel-gold' : 'border-pixel-border opacity-70')}>
            <span className="text-xl" aria-hidden>{i.glyph}</span>
            <div className="min-w-0">
              <p className="font-body font-semibold text-label text-pixel-text">{i.name}</p>
              <p className="font-body text-xs text-pixel-muted">{i.desc}</p>
              {i.unlocked
                ? <p className="font-body font-semibold text-label text-pixel-green mt-1">✓ TERBUKA</p>
                : (
                  <div className="mt-1.5 space-y-1">
                    <div className="h-2 border border-pixel-border bg-[#0b111c]" role="progressbar" aria-label={`Progres ${i.name}`}
                      aria-valuenow={i.progress} aria-valuemin={0} aria-valuemax={i.target}>
                      <div className="h-full bg-pixel-blue" style={{ width: `${Math.min(100, Math.round((i.progress / Math.max(1, i.target)) * 100))}%` }} />
                    </div>
                    <p className="font-body font-semibold text-label text-pixel-muted">{i.progress}/{i.target}</p>
                  </div>
                )}
            </div>
          </li>
        ))}
      </ul>
    </PixelPanel>
  )
}
