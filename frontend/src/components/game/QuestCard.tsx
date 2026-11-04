'use client'

import { PixelButton } from '@/components/ui/PixelButton'
import { CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Quest } from '@/lib/game/types'

const SOURCE_TAG: Record<Quest['source'], string | null> = {
  pool: null, career: 'DARI BLUEPRINT', custom: 'BUATANMU', plan: 'RENCANA',
}

export function QuestCard({ quest, onOpen }: { quest: Quest; onOpen: (q: Quest) => void }) {
  const cat = CATEGORY_META[quest.category]
  const tag = SOURCE_TAG[quest.source]
  return (
    <li className={cn('pixel-panel-subtle p-4 flex flex-col gap-2', quest.completed && 'opacity-80')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-x-2 gap-y-1 items-center">
            <span className="font-press text-[0.38rem]" style={{ color: cat.color }}>{cat.glyph} {cat.label.toUpperCase()}</span>
            {tag && <span className="font-press text-[0.34rem] px-1.5 py-0.5 bg-pixel-gold text-pixel-bg">{tag}</span>}
          </div>
          <h3 className="font-press text-[0.55rem] leading-relaxed text-pixel-text mt-1">{quest.title}</h3>
        </div>
        <span className="font-press text-[0.42rem] text-pixel-gold whitespace-nowrap" aria-label={`${quest.xp} XP dan ${quest.gold} gold`}>
          +{quest.xp} XP<br />◆{quest.gold}
        </span>
      </div>
      <p className="font-body text-sm text-pixel-muted line-clamp-2">{quest.description}</p>
      <div className="flex items-center justify-between pt-1 gap-2">
        <span className="font-press text-[0.36rem] text-pixel-muted">
          {DIFFICULTY_LABEL[quest.difficulty].toUpperCase()}{quest.minutes ? ` · ${quest.minutes} MNT` : ''}
        </span>
        {quest.completed
          ? <span className="font-press text-[0.4rem] text-pixel-green" role="status">✓ SELESAI</span>
          : <PixelButton size="sm" variant="secondary" onClick={() => onOpen(quest)}>Buka Quest</PixelButton>}
      </div>
      {quest.completed && quest.completion && (
        <details className="mt-1">
          <summary className="font-press text-[0.36rem] text-pixel-muted cursor-pointer">Lihat buktimu</summary>
          <p className="font-body text-sm text-pixel-text mt-2 whitespace-pre-wrap">{quest.completion.evidence}</p>
        </details>
      )}
    </li>
  )
}
