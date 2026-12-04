'use client'

import { cn } from '@/lib/utils'
import { fmt } from '@/lib/game/ui'
import type { GameState } from '@/lib/game/types'
import { Icon } from './icons'

export function LevelBadge({ level, className }: { level: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center justify-center min-w-[2.6rem] px-2 py-1 bg-pixel-gold text-pixel-bg font-body font-semibold text-label-lg border-2 border-pixel-gold-dark shadow-pixel-sm', className)}
      aria-label={`Level ${level}`}>
      LV {level}
    </span>
  )
}

/** Segmented "pixel" bar: the fill is cut into ticks so progress reads in discrete steps. */
export function XPProgressBar({ into, need, className, inlineOnPhone = false }: { into: number; need: number; className?: string; inlineOnPhone?: boolean }) {
  const pct = Math.min(100, Math.round((into / Math.max(1, need)) * 100))
  // `inlineOnPhone` puts "XP  [bar]  15 / 220" on one line below lg (the label row dissolves into the flex row).
  return (
    <div className={cn('space-y-1', inlineOnPhone && 'max-lg:flex max-lg:items-center max-lg:gap-2 max-lg:space-y-0', className)}>
      <div className={cn('flex justify-between font-body font-semibold text-label text-pixel-muted', inlineOnPhone && 'max-lg:contents')}>
        <span className={cn(inlineOnPhone && 'max-lg:order-1')}>XP</span>
        <span className={cn(inlineOnPhone && 'max-lg:order-3')}>{fmt(into)} / {fmt(need)}</span>
      </div>
      <div className={cn('relative h-3 w-full border-2 border-pixel-border bg-[#0b111c]', inlineOnPhone && 'max-lg:order-2 max-lg:flex-1 max-lg:min-w-0')} role="progressbar"
        aria-label="Progres XP level ini" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-gradient-to-b from-[#ffe08a] to-pixel-gold motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${pct}%` }} />
        <div aria-hidden className="absolute inset-0 pointer-events-none"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 calc(5% - 2px), rgba(11,17,28,.85) calc(5% - 2px) 5%)' }} />
      </div>
    </div>
  )
}

const STREAK_COPY: Record<GameState['streak']['status'], string> = {
  new: 'Mulai streak-mu hari ini',
  active: 'Streak aman hari ini',
  pending: 'Selesaikan satu quest untuk lanjut',
  protected: 'Tameng/istirahat siap melindungi',
  resting: 'Mulai lagi kapan saja — rekor tetap tersimpan',
}

export function StreakIndicator({ streak, compact = false }: { streak: GameState['streak']; compact?: boolean }) {
  const lit = streak.status === 'active' || streak.status === 'pending' || streak.status === 'protected'
  return (
    <div className="flex items-center gap-2" title={STREAK_COPY[streak.status]}>
      <Icon name="flame" size={compact ? 18 : 22} className={lit ? 'text-[#ff9f43]' : 'text-pixel-muted opacity-60'} />
      <div className="leading-tight">
        <p className="font-body font-semibold text-label-lg text-pixel-text">{streak.current} hari</p>
        {!compact && <p className="font-body text-xs text-pixel-muted">{STREAK_COPY[streak.status]}</p>}
      </div>
      {streak.shields > 0 && (
        <span className="inline-flex items-center gap-1 font-body font-semibold text-label text-pixel-blue" aria-label={`${streak.shields} tameng streak`}>
          <Icon name="shield" size={14} />{streak.shields}
        </span>
      )}
    </div>
  )
}

export function GoldCounter({ gold }: { gold: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-body font-semibold text-label-lg text-pixel-gold" aria-label={`${gold} gold`}>
      <Icon name="coin" size={16} />{fmt(gold)}
    </span>
  )
}

/** Top bar of the tracker: identity, XP meter and the three always-visible currencies. */
export function Hud({ state }: { state: GameState }) {
  const p = state.progress
  return (
    <section aria-label="Status karakter"
      className="pixel-panel p-3 sm:p-4 grid gap-2 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(200px,320px)_auto] lg:items-center">
      <div className="flex items-center gap-x-3 min-w-0">
        <LevelBadge level={p.level} className="shrink-0" />
        <span className="font-pixel text-lg text-pixel-text truncate min-w-0">{state.character.name}</span>
        <span className="font-body font-semibold text-label text-pixel-muted uppercase shrink-0">{p.rank.rank}</span>
      </div>
      <XPProgressBar into={p.xp_into_level} need={p.xp_for_next} inlineOnPhone />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <GoldCounter gold={p.gold} />
        <StreakIndicator streak={state.streak} compact />
        {p.skill_points > 0 && (
          <span className="inline-flex items-center gap-1 font-body font-semibold text-label text-pixel-green" aria-label={`${p.skill_points} poin skill`}>
            <Icon name="spark" size={14} />{p.skill_points} SP
          </span>
        )}
      </div>
    </section>
  )
}
