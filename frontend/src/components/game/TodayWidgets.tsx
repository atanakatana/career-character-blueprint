'use client'

import Link from 'next/link'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, EVENT_KIND_LABEL, fmt, fmtDate, localIso } from '@/lib/game/ui'
import { BossSprite } from './BossArena'
import { useGame } from './GameProvider'
import { Icon } from './icons'
import type { BossView, CalEvent, GameState } from '@/lib/game/types'

const HEAD = 'font-body font-semibold text-label-lg text-pixel-text'

/** This week's boss: sprite, HP and the one thing that matters (its weakness). Links to the arena. */
export function BossMini() {
  const boss = useAsync<BossView>(() => gameApi.boss())
  const b = boss.data
  return (
    <PixelPanel variant="subtle" padding="md" className="space-y-3" style={b ? { borderColor: b.boss.color } : undefined}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={HEAD}>Boss minggu ini</h2>
        {b && <span className="font-body font-semibold text-label text-pixel-muted">SISA {b.days_left} HARI</span>}
      </div>
      {boss.error && <p role="alert" className="font-body text-sm text-pixel-error">{boss.error}</p>}
      {!b && !boss.error && <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat boss…</p>}
      {b && (() => {
        const pct = Math.round((b.hp / Math.max(1, b.hp_max)) * 100)
        const weak = CATEGORY_META[b.boss.weak]
        return (
          <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 items-center">
            <div className="bg-[#141c2b] border-2 border-pixel-border grid place-items-center h-[88px]">
              <BossSprite boss={b.boss} anim={b.defeated ? 'hurt' : 'idle'} size={80} />
            </div>
            <div className="min-w-0 space-y-2">
              <div>
                <p className="font-pixel text-base leading-tight truncate" style={{ color: b.boss.color }}>{b.boss.name}</p>
                <p className="font-body font-semibold text-label text-pixel-muted truncate">{b.boss.tag.toUpperCase()}</p>
              </div>
              <div>
                <div className="flex justify-between font-body font-semibold text-label mb-1">
                  <span className="text-pixel-error">HP</span><span>{b.defeated ? 'TUMBANG' : `${fmt(b.hp)} / ${fmt(b.hp_max)}`}</span>
                </div>
                <div className="h-2.5 border border-pixel-border bg-[#0b111c]" role="progressbar" aria-label="HP boss minggu ini"
                  aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${pct}%`, background: b.boss.color }} />
                </div>
              </div>
              <p className="font-body text-xs" style={{ color: weak.color }}>Lemah: {weak.glyph} {weak.label} (×1,8)</p>
            </div>
          </div>
        )
      })()}
      <Link href="/dashboard/tracker/boss" className="inline-flex items-center gap-2 min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-gold hover:underline">
        <Icon name="sword" size={14} />Ke arena
      </Link>
    </PixelPanel>
  )
}

/** Next 14 days of calendar events, so "what's coming" sits next to "what to do now". */
export function AgendaMini({ today }: { today: string }) {
  const agenda = useAsync<CalEvent[]>(async () => {
    const t = new Date(`${today}T00:00:00`)
    const end = new Date(t); end.setDate(end.getDate() + 14)
    const months = [{ y: t.getFullYear(), m: t.getMonth() + 1 }]
    if (end.getMonth() !== t.getMonth()) months.push({ y: end.getFullYear(), m: end.getMonth() + 1 })
    const res = await Promise.all(months.map((x) => gameApi.calendar(x.y, x.m)))
    const lo = today, hi = localIso(end)
    return res.flatMap((r) => r.events)
      .filter((e) => e.date >= lo && e.date <= hi && !e.done)
      .sort((a, b) => (a.date + (a.start_time ?? '')).localeCompare(b.date + (b.start_time ?? '')))
  })
  const items = agenda.data
  return (
    <PixelPanel variant="subtle" padding="md" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className={HEAD}>Agenda 14 hari</h2>
        <Link href="/dashboard/tracker/calendar" className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-gold hover:underline">KALENDER</Link>
      </div>
      {agenda.error && <p role="alert" className="font-body text-sm text-pixel-error">{agenda.error}</p>}
      {!items && !agenda.error && <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat…</p>}
      {items && items.length === 0 && <p className="font-body text-sm text-pixel-muted">Belum ada jadwal. Tambahkan interview atau deadline di Kalender.</p>}
      {items && items.length > 0 && (
        <ul className="space-y-2">
          {items.slice(0, 4).map((e) => (
            <li key={e.id} className="pl-3 border-l-[3px] border-pixel-blue">
              <p className="font-body font-semibold text-label text-pixel-blue uppercase">
                {e.date === today ? 'Hari ini' : fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                {e.start_time ? ` · ${e.start_time.slice(0, 5)}` : ''} · {EVENT_KIND_LABEL[e.kind] ?? e.kind}
              </p>
              <p className="font-body text-sm text-pixel-text truncate">{e.title}</p>
            </li>
          ))}
          {items.length > 4 && <li className="font-body text-xs text-pixel-muted">+{items.length - 4} jadwal lainnya</li>}
        </ul>
      )}
    </PixelPanel>
  )
}

/** Streak / best / level-ups at a glance. All values come straight from server state. */
export function StatTiles({ state }: { state: GameState }) {
  const tiles: { label: string; value: string; sub: string; icon: 'flame' | 'sword' | 'spark' }[] = [
    { label: 'STREAK', value: `${state.streak.current}`, sub: `Rekor ${state.streak.longest} hari`, icon: 'flame' },
    { label: 'ATK', value: `${state.stats.atk}`, sub: `Crit ${Math.round(state.stats.crit_chance * 100)}%`, icon: 'sword' },
    { label: 'SKILL', value: `${state.progress.skill_points}`, sub: state.progress.skill_points > 0 ? 'Poin siap dipakai' : 'Naik level untuk poin', icon: 'spark' },
  ]
  return (
    <ul className="grid grid-cols-3 gap-2" aria-label="Ringkasan karakter">
      {tiles.map((t) => (
        <li key={t.label} className="pixel-panel-subtle p-2.5 min-w-0">
          <p className="inline-flex items-center gap-1 font-body font-semibold text-label text-pixel-muted"><Icon name={t.icon} size={12} />{t.label}</p>
          <p className="font-press text-xl text-pixel-text leading-none my-1">{t.value}</p>
          <p className="font-body text-label text-pixel-muted leading-tight">{t.sub}</p>
        </li>
      ))}
    </ul>
  )
}

/** Career tie-in: only real Blueprint data, and a quiet note when none is linked. */
export function CareerTeaser() {
  const { state } = useGame()
  const c = state.career
  return (
    <PixelPanel variant="accent" padding="md" className="space-y-1.5">
      <h2 className={HEAD}>Arah kariermu</h2>
      {c.linked ? (
        <>
          <p className="font-body text-sm text-pixel-text"><b>{c.character_title}</b> · {c.mbti_type} · {c.hd_type}</p>
          <p className="font-body text-xs text-pixel-muted">Quest bertanda &quot;DARI BLUEPRINT&quot; diambil dari hasil ini.</p>
        </>
      ) : (
        <p className="font-body text-sm text-pixel-muted">Tujuan: {state.character.target_job ?? '—'}. Selesaikan Blueprint agar quest ikut dipersonalisasi.</p>
      )}
    </PixelPanel>
  )
}
