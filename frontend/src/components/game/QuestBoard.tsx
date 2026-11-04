'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelTextarea } from '@/components/ui/PixelTextarea'
import { QuestCard } from './QuestCard'
import { QuestDetailModal } from './QuestDetailModal'
import { HabitManager } from './HabitManager'
import { useGame } from './GameProvider'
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
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-press text-[0.4rem] text-pixel-gold uppercase tracking-widest">{b ? fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Hari ini'}</p>
          <h1 className="font-pixel text-xl text-pixel-text">Papan Quest</h1>
          {b && <p className="font-body text-sm text-pixel-muted mt-1" aria-live="polite">{b.done} dari {b.total} quest selesai</p>}
        </div>
        <div className="text-right">
          <PixelButton size="sm" variant="secondary" disabled={restBusy} onClick={rest} aria-pressed={s.resting_today}>
            {s.resting_today ? '☾ Batalkan hari istirahat' : '☾ Hari istirahat'}
          </PixelButton>
          <p className="font-body text-xs text-pixel-muted mt-1">Jatah minggu ini: {s.rest_days_used}/{s.rest_days_allowed} · menjaga streak</p>
        </div>
      </header>

      <PixelPanel variant="accent" padding="sm" role="note">
        <p className="font-press text-[0.42rem] text-pixel-gold">{state.modifier.name.toUpperCase()}</p>
        <p className="font-body text-sm text-pixel-text">{state.modifier.desc}</p>
      </PixelPanel>

      {board.error && <p role="alert" className="font-press text-[0.4rem] text-pixel-error">{board.error}</p>}
      {board.loading && !b && <p className="font-press text-[0.4rem] text-pixel-muted" role="status">Memuat quest…</p>}
      {b && (
        <ul className="grid gap-3 md:grid-cols-2" aria-label="Daftar quest hari ini">
          {b.quests.map((q) => <QuestCard key={q.key} quest={q} onOpen={setActive} />)}
        </ul>
      )}

      {notice && <p role="status" className="font-body text-sm text-pixel-gold">{notice}</p>}

      <HabitManager habits={habits.data?.habits ?? []} max={content.limits.max_active_habits}
        onChange={(h) => { habits.setData({ habits: h }); void board.reload() }} />

      <PixelPanel padding="md" className="space-y-3">
        <h2 className="font-press text-[0.55rem] text-pixel-text">Rencana personal dari bacaanmu</h2>
        <PixelTextarea label="Ringkasan bacaan hari ini" rows={3} value={reading} maxLength={4000} maxCount={4000}
          onChange={(e) => setReading(e.target.value)} placeholder="Apa yang kamu baca/pelajari hari ini terkait arah kariermu?" />
        <PixelButton size="sm" variant="primary" disabled={planBusy} onClick={plan}>{planBusy ? 'Menyusun…' : 'Buat Quest Personal'}</PixelButton>
      </PixelPanel>

      {active && <QuestDetailModal quest={active} onClose={() => setActive(null)} onSubmit={claim} />}
    </div>
  )
}
