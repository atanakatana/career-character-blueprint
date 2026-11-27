'use client'

import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { cn } from '@/lib/utils'
import { GamePanel, SectionTitle } from './ui'

export function AchievementsList() {
  const a = useAsync(() => gameApi.achievements())
  const items = a.data?.items ?? []
  const unlocked = items.filter((i) => i.unlocked).length
  return (
    <GamePanel as="section" padding="lg" aria-labelledby="ch-ach-title" className="space-y-4">
      <SectionTitle id="ch-ach-title">★ Pencapaian · {unlocked}/{items.length}</SectionTitle>
      {a.loading && !a.data && <p role="status" className="font-body text-sm text-lq-label">Memuat…</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((i) => (
          <li key={i.id} className={cn('flex gap-3 border-2 p-3.5', i.unlocked ? 'border-pixel-gold bg-[#211E16]' : 'border-pixel-border bg-lq-inner')}>
            <span className={cn('grid h-10 w-10 flex-none place-items-center border-2 text-xl', i.unlocked ? 'border-pixel-gold' : 'border-pixel-border opacity-60 grayscale')} aria-hidden>
              {i.glyph}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('font-body text-[15px] font-bold', i.unlocked ? 'text-white' : 'text-lq-meta')}>{i.name}</p>
              <p className="mt-0.5 font-body text-xs leading-relaxed text-lq-body">{i.desc}</p>
              {i.unlocked ? (
                <p className="mt-1.5 font-body text-xs font-bold uppercase tracking-wide text-pixel-green">✓ Terbuka</p>
              ) : (
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 border border-lq-line bg-lq-track" role="progressbar" aria-label={`Progres ${i.name}`}
                    aria-valuenow={i.progress} aria-valuemin={0} aria-valuemax={i.target}>
                    <div className="h-full bg-pixel-blue" style={{ width: `${Math.min(100, (i.progress / Math.max(1, i.target)) * 100)}%` }} />
                  </div>
                  <span className="font-body text-xs font-bold tabular-nums text-lq-label">{i.progress}/{i.target}</span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </GamePanel>
  )
}
