'use client'

import { cn } from '@/lib/utils'
import { fmt } from '@/lib/game/ui'
import type { GameState } from '@/lib/game/types'

export function LevelBadge({ level, className }: { level: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center justify-center min-w-[2.6rem] px-2 py-1 bg-pixel-gold text-pixel-bg font-press text-[0.5rem] border-2 border-pixel-gold-dark', className)}
      aria-label={`Level ${level}`}>
      LV {level}
    </span>
  )
}

export function XPProgressBar({ into, need, className }: { into: number; need: number; className?: string }) {
  const pct = Math.min(100, Math.round((into / Math.max(1, need)) * 100))
  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex justify-between font-press text-[0.38rem] text-pixel-muted">
        <span>XP</span><span>{fmt(into)} / {fmt(need)}</span>
      </div>
      <div className="h-3 w-full border-2 border-pixel-border bg-pixel-panel" role="progressbar"
        aria-label="Progres XP level ini" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-pixel-gold motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${pct}%` }} />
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
      <span className={cn('text-lg leading-none', lit ? '' : 'grayscale opacity-60')} aria-hidden>🔥</span>
      <div className="leading-tight">
        <p className="font-press text-[0.5rem] text-pixel-text">{streak.current} hari</p>
        {!compact && <p className="font-body text-xs text-pixel-muted">{STREAK_COPY[streak.status]}</p>}
      </div>
      {streak.shields > 0 && (
        <span className="font-press text-[0.4rem] text-pixel-blue" aria-label={`${streak.shields} tameng streak`}>🛡{streak.shields}</span>
      )}
    </div>
  )
}

export function GoldCounter({ gold }: { gold: number }) {
  return (
    <span className="font-press text-[0.5rem] text-pixel-gold" aria-label={`${gold} gold`}>◆ {fmt(gold)}</span>
  )
}

export function Hud({ state }: { state: GameState }) {
  const p = state.progress
  return (
    <section aria-label="Status karakter" className="pixel-panel p-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <LevelBadge level={p.level} />
          <span className="font-pixel text-base text-pixel-text truncate">{state.character.name}</span>
          <span className="font-press text-[0.4rem] text-pixel-muted uppercase">{p.rank.rank}</span>
        </div>
        <XPProgressBar into={p.xp_into_level} need={p.xp_for_next} />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <GoldCounter gold={p.gold} />
        <StreakIndicator streak={state.streak} compact />
        {p.skill_points > 0 && (
          <span className="font-press text-[0.4rem] text-pixel-green" aria-label={`${p.skill_points} poin skill`}>✦ {p.skill_points} SP</span>
        )}
      </div>
    </section>
  )
}
