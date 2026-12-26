'use client'

import { CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Quest } from '@/lib/game/types'
import { GameButton } from './ui'

const SOURCE_TAG: Record<Quest['source'], string | null> = {
  pool: null, career: 'DARI BLUEPRINT', custom: 'BUATANMU', plan: 'RENCANA',
}

/** One quest on the board, in the Mk42 mission-card style (_design-ref reluma-quest.css .r37-mission). */
export function QuestCard({ quest, onOpen }: { quest: Quest; onOpen: (q: Quest) => void }) {
  const cat = CATEGORY_META[quest.category]
  const tag = SOURCE_TAG[quest.source]
  // Once claimed, show what the server actually paid out (a Critical doubles it), not the estimate.
  const paid = quest.completed ? quest.completion : null
  const { xp, gold } = paid ?? quest
  return (
    <li className={cn('flex min-w-0 gap-3 border-2 bg-pixel-panel p-4 shadow-[4px_4px_0_#090e17] sm:gap-[15px] sm:p-5',
      quest.completed ? 'border-[#345C4B]' : 'border-pixel-border')}>
      <span aria-hidden="true" style={{ color: quest.completed ? '#5CE27A' : cat.color }}
        className="grid h-9 w-9 flex-none place-items-center border border-[#40506A] bg-[#121C2D] font-pixel text-2xl leading-none sm:h-10 sm:w-10">
        {quest.completed ? '✓' : cat.glyph}
      </span>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-body text-xs font-bold uppercase tracking-[1.4px]" style={{ color: cat.color }}>{cat.label}</span>
            {tag && <span className="bg-pixel-gold px-1.5 py-px font-body text-xs font-bold tracking-wide text-pixel-bg">{tag}</span>}
          </div>
          <span className="whitespace-nowrap font-body text-xs text-lq-body">
            {DIFFICULTY_LABEL[quest.difficulty]}{quest.minutes ? ` · ${quest.minutes} menit` : ''}
          </span>
        </div>

        <h3 className="mb-1.5 mt-2 break-words font-pixel text-[21px] font-semibold leading-tight text-white sm:text-2xl">{quest.title}</h3>
        <p className="line-clamp-2 font-body text-[13px] leading-[1.7] text-lq-body">{quest.description}</p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
          <span className="font-body text-[13px] text-lq-body" aria-label={`${paid ? 'Hadiah didapat: ' : ''}${paid?.crit ? 'Critical, ' : ''}${xp} XP dan ${gold} gold`}>
            <b className="font-bold text-pixel-gold">{paid?.crit ? '✦ Critical! ' : ''}+{xp} XP</b> · {gold} gold
          </span>
          {quest.completed
            ? <span className="font-body text-sm font-bold text-pixel-green" role="status">✓ Selesai</span>
            : <GameButton size="sm" onClick={() => onOpen(quest)}>Buka Quest</GameButton>}
        </div>

        {quest.completed && quest.completion && (
          <details className="mt-3 border-t border-pixel-border pt-1">
            <summary className="flex min-h-11 cursor-pointer items-center font-body text-[13px] font-semibold text-lq-meta hover:text-white">Lihat buktimu</summary>
            <p className="whitespace-pre-wrap break-words pb-1 font-body text-sm text-pixel-text">{quest.completion.evidence}</p>
          </details>
        )}
      </div>
    </li>
  )
}
