'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { GameButton, GameIcon, GamePanel, GameTextarea, Kicker, SectionTitle } from './ui'
import { QuestCard } from './QuestCard'
import { QuestDetailModal } from './QuestDetailModal'
import { HabitManager } from './HabitManager'
import { useGame } from './GameProvider'
import { AgendaMini, BossMini, CareerTeaser, StatTiles } from './TodayWidgets'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { fmtDate } from '@/lib/game/ui'
import type { Board, Quest } from '@/lib/game/types'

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
      {/* Heading + progress box: Mk42 reluma-quest.css .r37-heading / .r37-progress. Counts come from the server board. */}
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <Kicker>Papan misi · {b ? fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Hari ini'}</Kicker>
          <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Papan Quest</h1>
          <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Kerjakan quest di dunia nyata, tulis buktinya, lalu klaim hadiahnya.</p>
        </div>
        {b && (
          <div className="flex flex-none items-center gap-3.5 border-2 border-[#3D4B63] bg-[#162132] px-4 py-3.5">
            <div className="flex max-w-[180px] flex-wrap gap-1.5" aria-hidden="true">
              {Array.from({ length: b.total }, (_, i) => (
                <span key={i} className={cn('grid h-[29px] w-[29px] place-items-center border-2 font-body text-sm font-bold leading-none',
                  i < b.done ? 'border-pixel-green bg-pixel-green text-pixel-bg' : 'border-[#62728B] text-[#C3D0E0]')}>{i + 1}</span>
              ))}
            </div>
            <div>
              {/* Numbers in Inter: Pixelify Sans draws 5≈S, 8≈B, 0≈D (INTEGRATION_PLAN_V2 §7). */}
              <strong className={cn('block whitespace-nowrap font-body text-[22px] font-bold tabular-nums leading-tight', allDone ? 'text-pixel-green' : 'text-white')}>{b.done} / {b.total}</strong>
              <small className="block font-body text-xs text-[#B4C1D5]" aria-live="polite">{allDone ? 'Semua quest hari ini selesai' : `${b.done} dari ${b.total} quest selesai`}</small>
            </div>
          </div>
        )}
      </header>

      {/* Weekly modifier (Mk42 .r40-week) + rest day */}
      <div className="flex flex-wrap items-center gap-3">
        <div role="note" className="flex flex-[1_1_320px] items-start gap-2.5 border-2 border-pixel-border border-l-4 border-l-pixel-gold bg-pixel-panel px-3.5 py-2.5 font-body text-sm leading-relaxed text-lq-meta">
          <GameIcon name="spark" className="mt-1 text-pixel-gold" />
          <span><strong className="text-pixel-gold">{state.modifier.name}</strong> · {state.modifier.desc}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <GameButton size="sm" variant="alt" disabled={restBusy} onClick={rest} aria-pressed={s.resting_today}>
            {s.resting_today ? '☾ Batalkan hari istirahat' : '☾ Hari istirahat'}
          </GameButton>
          <p className="font-body text-xs text-lq-label">Jatah minggu ini: {s.rest_days_used}/{s.rest_days_allowed} · menjaga streak</p>
        </div>
      </div>

      {/* From 1360px the tracker content is wide enough for 2 quest columns of ≥340px plus a 300px widget column
          on the right; below that the widgets follow the quests (never squeeze cards under 340px: T-09). */}
      <div className="space-y-5 min-[1360px]:grid min-[1360px]:grid-cols-[minmax(0,1fr)_300px] min-[1360px]:items-start min-[1360px]:gap-5 min-[1360px]:space-y-0">
      <div className="min-w-0 space-y-5">
      {board.error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{board.error}</p>}
      {board.loading && !b && <p className="font-body text-sm text-lq-label" role="status">Memuat quest…</p>}
      {b && <h2 className="sr-only">Quest hari ini</h2>}
      {b && (
        // Columns follow the list's own width, not the screen's (T-09): at most 2 (each at least half the row), never
        // narrower than 340px, so phones get 1 and tablets/desktops 2, as in reskin v1 (Ata's board has ~10 quests a day).
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(340px,calc(50%_-_7px))),1fr))] gap-3.5" aria-label="Daftar quest hari ini">
          {b.quests.map((q) => <QuestCard key={q.key} quest={q} onOpen={setActive} />)}
        </ul>
      )}

      {notice && <p role="status" className="border-2 border-[#40775B] bg-[#183129] px-4 py-3 font-body text-sm text-[#D3F5DF]">{notice}</p>}
      </div>

      {/* Ata's Today widgets (K2): beside the quests on wide screens, after them otherwise. */}
      <section aria-labelledby="qb-today" className="min-w-0 space-y-3">
        <SectionTitle id="qb-today">Ringkasan hari ini</SectionTitle>
        {/* Multi-column flow (max 2 columns, each ≥340px; 1 column in the 300px side column) so short widgets
            don't leave gaps next to tall ones. */}
        <div className="gap-3.5 [columns:2_340px] [&>*]:mb-3.5 [&>*]:break-inside-avoid">
          <BossMini />
          <AgendaMini today={state.today} />
          <CareerTeaser />
          <StatTiles state={state} />
        </div>
      </section>
      </div>

      <HabitManager habits={habits.data?.habits ?? []} max={content.limits.max_active_habits}
        onChange={(h) => { habits.setData({ habits: h }); void board.reload() }} />

      <GamePanel as="section" padding="lg" aria-labelledby="qb-plan-title" className="space-y-4">
        <div>
          <Kicker>Rencana personal</Kicker>
          <h2 id="qb-plan-title" className="mt-1 font-pixel text-[24px] font-semibold leading-tight text-white sm:text-[27px]">Rencana personal dari bacaanmu</h2>
          <p className="mt-1 font-body text-[13px] text-lq-body">Ceritakan apa yang kamu baca atau pelajari hari ini. Quest baru disusun dari situ.</p>
        </div>
        <GameTextarea label="Ringkasan bacaan hari ini" rows={3} value={reading} maxLength={4000} maxCount={4000}
          onChange={(e) => setReading(e.target.value)} placeholder="Apa yang kamu baca/pelajari hari ini terkait arah kariermu?" />
        <GameButton disabled={planBusy} onClick={plan}>{planBusy ? 'Menyusun…' : 'Buat Quest Personal'}</GameButton>
      </GamePanel>

      {active && <QuestDetailModal quest={active} onClose={() => setActive(null)} onSubmit={claim} />}
    </div>
  )
}
