'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelTextarea } from '@/components/ui/PixelTextarea'
import { QuestCard } from './QuestCard'
import { QuestDetailModal } from './QuestDetailModal'
import { HabitManager } from './HabitManager'
import { useGame } from './GameProvider'
import { AgendaMini, BossMini, CareerTeaser, StatTiles } from './TodayWidgets'
import { Icon } from './icons'
import { cn } from '@/lib/utils'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { fmtDate } from '@/lib/game/ui'
import type { Board, Quest } from '@/lib/game/types'
import { PixelLoader } from '@/components/ui/PixelLoader'

export function QuestBoard() {
  const { state, content, setState, celebrate } = useGame()
  const board = useAsync<Board>(() => gameApi.board())
  const habits = useAsync(() => gameApi.habits())
  const [active, setActive] = useState<Quest | null>(null)
  const [reading, setReading] = useState('')
  const [planBusy, setPlanBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [restBusy, setRestBusy] = useState(false)

  const claim = async (evidence: string) => {
    if (!active) return
    const res = await gameApi.complete(active.key, evidence)
    setActive(null)
    celebrate(res)
    await board.reload()
    await habits.reload()
  }

  const plan = async () => {
    if (reading.trim().length < 30) { setNotice('Ceritakan bacaanmu minimal 30 karakter agar quest punya konteks.'); return }
    setPlanBusy(true); setNotice('')
    try {
      const res = await gameApi.generate(reading.trim(), state.character.target_job ?? 'Karier')
      board.setData(res.board)
      setNotice(res.source === 'generated' ? 'Rencana personal dibuat dengan AI.' : 'AI belum tersedia — memakai rencana contoh yang tetap bisa kamu kerjakan.')
      setReading('')
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Gagal membuat rencana.') }
    finally { setPlanBusy(false) }
  }

  const rest = async () => {
    setRestBusy(true)
    try { setState(state.streak.resting_today ? await gameApi.cancelRest() : await gameApi.declareRest()) }
    catch (e) { setNotice(e instanceof Error ? e.message : 'Gagal mengubah hari istirahat.') }
    finally { setRestBusy(false) }
  }

  const b = board.data
  const s = state.streak
  const allDone = !!b && b.total > 0 && b.done >= b.total
  return (
    <div className="space-y-6">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)] xl:items-start">
        {/* ── Primary column: what to do now ─────────────── */}
        <div className="space-y-5 min-w-0">
          <PixelPanel padding="md" className="space-y-4">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-body font-semibold text-label text-pixel-gold uppercase tracking-widest">{b ? fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Hari ini'}</p>
                <h1 className="font-pixel text-2xl text-pixel-text">Papan Quest</h1>
              </div>
              <div className="w-full sm:w-auto text-left sm:text-right">
                <PixelButton size="sm" variant="secondary" disabled={restBusy} onClick={rest} aria-pressed={s.resting_today}>
                  <Icon name="moon" size={14} />{s.resting_today ? 'Batalkan hari istirahat' : 'Hari istirahat'}
                </PixelButton>
                <p className="font-body text-xs text-pixel-muted mt-1">Jatah minggu ini: {s.rest_days_used}/{s.rest_days_allowed} · menjaga streak</p>
              </div>
            </header>

            {b && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3" aria-live="polite">
                <p className="flex items-baseline gap-2">
                  <span className={cn('font-press text-5xl leading-none', allDone ? 'text-pixel-green' : 'text-pixel-gold')}>{b.done}</span>
                  <span className="font-press text-2xl text-pixel-muted">/ {b.total}</span>
                </p>
                <div className="flex-1 min-w-[12rem] space-y-2">
                  <ul className="flex gap-1.5" aria-hidden>
                    {Array.from({ length: b.total }).map((_, i) => (
                      <li key={i} className={cn('flex-1 h-2.5 border', i < b.done ? 'bg-pixel-gold border-pixel-gold-dark' : 'bg-[#0b111c] border-[#40536f]')} />
                    ))}
                  </ul>
                  <p className="font-body text-sm text-pixel-muted">
                    {allDone ? 'Semua quest hari ini selesai. Boss dan karaktermu sudah merasakannya.' : `${b.done} dari ${b.total} quest selesai — satu langkah kecil sudah cukup menjaga streak.`}
                  </p>
                </div>
              </div>
            )}
          </PixelPanel>

          <div className="border-2 border-pixel-border border-l-4 border-l-pixel-gold bg-pixel-panel px-4 py-3" role="note">
            <p className="font-body font-semibold text-label text-pixel-gold">{state.modifier.name.toUpperCase()}</p>
            <p className="font-body text-sm text-[#c4d0df]">{state.modifier.desc}</p>
          </div>

          {board.error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{board.error}</p>}
          {board.loading && !b && <PixelLoader label="Memuat quest…" />}
          {b && <h2 className="sr-only">Quest hari ini</h2>}
          {b && (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2" aria-label="Daftar quest hari ini">
              {b.quests.map((q) => <QuestCard key={q.key} quest={q} onOpen={setActive} />)}
            </ul>
          )}
          {notice && <p role="status" className="font-body text-sm text-pixel-gold">{notice}</p>}
        </div>

        {/* ── Side column: boss, agenda, stats ───────────── */}
        <div className="space-y-5 min-w-0">
          <BossMini />
          <StatTiles state={state} />
          <AgendaMini today={state.today} />
          <CareerTeaser />
        </div>
      </div>

      <HabitManager habits={habits.data?.habits ?? []} max={content.limits.max_active_habits}
        onChange={(h) => { habits.setData({ habits: h }); void board.reload() }} />

      <PixelPanel padding="md" className="space-y-3">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Rencana personal dari bacaanmu</h2>
        <PixelTextarea label="Ringkasan bacaan hari ini" rows={3} value={reading} maxLength={4000} maxCount={4000}
          onChange={(e) => setReading(e.target.value)} placeholder="Apa yang kamu baca/pelajari hari ini terkait arah kariermu?" />
        <PixelButton size="sm" variant="primary" disabled={planBusy} onClick={plan}>{planBusy ? 'Menyusun…' : 'Buat Quest Personal'}</PixelButton>
      </PixelPanel>

      {active && <QuestDetailModal quest={active} onClose={() => setActive(null)} onSubmit={claim} />}
    </div>
  )
}
