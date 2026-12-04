'use client'

import { PixelButton } from '@/components/ui/PixelButton'
import { CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Difficulty, Quest } from '@/lib/game/types'
import { Icon } from './icons'

const SOURCE_TAG: Record<Quest['source'], string | null> = {
  pool: null, career: 'DARI BLUEPRINT', custom: 'BUATANMU', plan: 'RENCANA',
}
const DIFFICULTY_STEPS: Record<Difficulty, number> = { easy: 1, normal: 2, hard: 3, epic: 4 }

/** Four pips; `n` lit. Colour comes from the quest's category so the card reads at a glance. */
function DifficultyPips({ level, color }: { level: Difficulty; color: string }) {
  const n = DIFFICULTY_STEPS[level]
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className="block w-2 h-2 border" style={{ borderColor: color, background: i <= n ? color : 'transparent' }} />
      ))}
    </span>
  )
}

export function QuestCard({ quest, onOpen }: { quest: Quest; onOpen: (q: Quest) => void }) {
  const cat = CATEGORY_META[quest.category]
  const tag = SOURCE_TAG[quest.source]
  const done = quest.completed
  return (
    <li className={cn('relative pixel-panel-subtle p-4 pl-5 flex flex-col gap-2.5 overflow-hidden motion-safe:transition-colors',
      done ? 'bg-[#16231f]' : 'hover:border-pixel-gold')} style={done ? { borderColor: '#2f6b44' } : undefined}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: done ? '#5CE27A' : cat.color }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-x-2 gap-y-1 items-center">
            <span className="font-body font-semibold text-label" style={{ color: cat.color }}>{cat.glyph} {cat.label.toUpperCase()}</span>
            {tag && <span className="font-body font-semibold text-label px-1.5 py-0.5 bg-pixel-gold text-pixel-bg">{tag}</span>}
          </div>
          <h3 className={cn('font-pixel text-lg leading-snug mt-1', done ? 'text-pixel-muted line-through decoration-pixel-green/60' : 'text-pixel-text')}>{quest.title}</h3>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1 font-body font-semibold text-label" aria-label={`${quest.xp} XP dan ${quest.gold} gold`}>
          <span className="px-1.5 py-0.5 border border-pixel-blue/60 text-pixel-blue">+{quest.xp} XP</span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-pixel-gold/60 text-pixel-gold"><Icon name="coin" size={11} />{quest.gold}</span>
        </div>
      </div>
      <p className="font-body text-sm text-pixel-muted line-clamp-2">{quest.description}</p>
      <div className="flex items-center justify-between pt-1 gap-2">
        <span className="inline-flex items-center gap-2 font-body font-semibold text-label text-pixel-muted">
          <DifficultyPips level={quest.difficulty} color={cat.color} />
          {DIFFICULTY_LABEL[quest.difficulty].toUpperCase()}{quest.minutes ? ` · ${quest.minutes} MNT` : ''}
        </span>
        {done
          ? <span className="inline-flex items-center gap-1.5 font-body font-semibold text-label text-pixel-green" role="status"><Icon name="check" size={14} />SELESAI</span>
          : <PixelButton size="sm" variant="secondary" onClick={() => onOpen(quest)}>Buka Quest</PixelButton>}
      </div>
      {done && quest.completion && (
        <details className="mt-1">
          <summary className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-muted cursor-pointer">Lihat buktimu</summary>
          <p className="font-body text-sm text-pixel-text mt-2 whitespace-pre-wrap">{quest.completion.evidence}</p>
        </details>
      )}
    </li>
  )
}
