'use client'

import Link from 'next/link'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, EVENT_KIND_LABEL, fmt, fmtDate, localIso } from '@/lib/game/ui'
import { BossSprite } from './BossArena'
import { useGame } from './GameProvider'
import { GameIcon, GamePanel } from './ui'
import type { BossView, CalEvent, GameState } from '@/lib/game/types'

/*
 * Side widgets of the Today board (Ata, sprint17). Data and logic are Ata's; the look follows the Mk42
 * panels (reskin-v2): neutral frames, gold only for links, numbers in Inter (K3).
 */
const HEAD = 'font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold'
const LINK = 'inline-flex items-center gap-1.5 min-h-11 min-[1000px]:min-h-10 font-body text-xs font-bold uppercase tracking-[1.2px] text-pixel-gold hover:text-white'
const LOADING = 'font-body text-sm text-lq-label'

/** This week's boss: sprite, HP and the one thing that matters (its weakness). Links to the arena. */
export function BossMini() {
  const boss = useAsync<BossView>(() => gameApi.boss())
  const b = boss.data
  return (
    <GamePanel as="section" padding="md" aria-labelledby="tw-boss" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 id="tw-boss" className={HEAD}>Boss minggu ini</h3>
        {b && <span className="font-body text-xs text-lq-label">Sisa {b.days_left} hari</span>}
      </div>
      {boss.error && <p role="alert" className="font-body text-sm text-pixel-error">{boss.error}</p>}
      {!b && !boss.error && <p role="status" className={LOADING}>Memuat boss…</p>}
      {b && (() => {
        const pct = Math.round((b.hp / Math.max(1, b.hp_max)) * 100)
        const weak = CATEGORY_META[b.boss.weak]
        return (
          <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 items-center">
            <div className="grid h-[88px] place-items-center border-2 border-pixel-border bg-lq-inner">
              <BossSprite boss={b.boss} anim={b.defeated ? 'hurt' : 'idle'} size={80} />
            </div>
            <div className="min-w-0 space-y-2">
              <div>
                <p className="truncate font-pixel text-lg font-semibold leading-tight" style={{ color: b.boss.color }}>{b.boss.name}</p>
                <p className="truncate font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">{b.boss.tag}</p>
              </div>
              <div>
                <div className="mb-1 flex justify-between font-body text-xs font-bold">
                  <span className="text-pixel-error">HP</span><span className="tabular-nums text-white">{b.defeated ? 'Tumbang' : `${fmt(b.hp)} / ${fmt(b.hp_max)}`}</span>
                </div>
                <div className="h-2.5 border border-lq-line bg-lq-track" role="progressbar" aria-label="HP boss minggu ini"
                  aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${pct}%`, background: b.boss.color }} />
                </div>
              </div>
              <p className="font-body text-xs" style={{ color: weak.color }}>Lemah: {weak.glyph} {weak.label} (×1,8)</p>
            </div>
          </div>
        )
      })()}
      <Link href="/dashboard/tracker/boss" className={LINK}>
        <GameIcon name="boss" size={14} />Ke arena
      </Link>
    </GamePanel>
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
    <GamePanel as="section" padding="md" aria-labelledby="tw-agenda" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 id="tw-agenda" className={HEAD}>Agenda 14 hari</h3>
        <Link href="/dashboard/tracker/calendar" className={LINK}>Kalender</Link>
      </div>
      {agenda.error && <p role="alert" className="font-body text-sm text-pixel-error">{agenda.error}</p>}
      {!items && !agenda.error && <p role="status" className={LOADING}>Memuat…</p>}
      {items && items.length === 0 && <p className="font-body text-sm leading-relaxed text-lq-body">Belum ada jadwal. Tambahkan interview atau deadline di Kalender.</p>}
      {items && items.length > 0 && (
        <ul className="space-y-2">
          {items.slice(0, 4).map((e) => (
            <li key={e.id} className="border-l-[3px] border-pixel-blue pl-3">
              <p className="font-body text-xs font-bold uppercase tracking-[1px] text-pixel-blue">
                {e.date === today ? 'Hari ini' : fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                {e.start_time ? ` · ${e.start_time.slice(0, 5)}` : ''} · {EVENT_KIND_LABEL[e.kind] ?? e.kind}
              </p>
              <p className="truncate font-body text-sm text-white">{e.title}</p>
            </li>
          ))}
          {items.length > 4 && <li className="font-body text-xs text-lq-label">+{items.length - 4} jadwal lainnya</li>}
        </ul>
      )}
    </GamePanel>
  )
}

/** Streak / best / level-ups at a glance. All values come straight from server state. */
export function StatTiles({ state }: { state: GameState }) {
  const tiles: { label: string; value: string; sub: string; icon: 'flame' | 'boss' | 'spark' }[] = [
    { label: 'Streak', value: `${state.streak.current}`, sub: `Rekor ${state.streak.longest} hari`, icon: 'flame' },
    { label: 'ATK', value: `${state.stats.atk}`, sub: `Crit ${Math.round(state.stats.crit_chance * 100)}%`, icon: 'boss' },
    { label: 'Skill', value: `${state.progress.skill_points}`, sub: state.progress.skill_points > 0 ? 'Poin siap dipakai' : 'Naik level untuk poin', icon: 'spark' },
  ]
  return (
    <ul className="grid grid-cols-3 gap-2" aria-label="Ringkasan karakter">
      {tiles.map((t) => (
        <li key={t.label} className="min-w-0 border-2 border-pixel-border bg-lq-inner p-2.5">
          <p className="inline-flex items-center gap-1 font-body text-xs font-bold uppercase tracking-[1px] text-lq-label"><GameIcon name={t.icon} size={12} />{t.label}</p>
          <p className="my-1 font-body text-[22px] font-bold tabular-nums leading-none text-white">{t.value}</p>
          <p className="font-body text-xs leading-tight text-lq-body">{t.sub}</p>
        </li>
      ))}
    </ul>
  )
}

/**
 * Career tie-in: only real Blueprint data. With none linked, the copy must hold for both "never filled
 * it in" and "submitted, report still being written" (T-06): the server only reports linked/not linked.
 */
export function CareerTeaser() {
  const { state } = useGame()
  const c = state.career
  return (
    <GamePanel as="section" padding="md" aria-labelledby="tw-career" className="space-y-1.5">
      <h3 id="tw-career" className={HEAD}>Arah kariermu</h3>
      {c.linked ? (
        <>
          <p className="font-body text-sm text-white"><b>{c.character_title}</b> · {c.mbti_type} · {c.hd_type}</p>
          <p className="font-body text-xs leading-relaxed text-lq-body">Quest bertanda &quot;DARI BLUEPRINT&quot; diambil dari hasil ini.</p>
        </>
      ) : (
        <>
          <p className="font-body text-sm text-white">Tujuan: {state.character.target_job ?? '—'}</p>
          <p className="font-body text-xs leading-relaxed text-lq-body">
            Belum ada Career Blueprint yang selesai untuk akun ini. Kalau kamu sudah mengisinya, quest akan ikut dipersonalisasi otomatis begitu laporannya jadi.
          </p>
          <Link href="/create" className={LINK}>Belum mengisi? Buat Career Blueprint →</Link>
        </>
      )}
    </GamePanel>
  )
}
