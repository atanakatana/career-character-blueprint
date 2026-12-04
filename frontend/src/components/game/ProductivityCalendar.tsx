'use client'

import { useEffect, useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelInput } from '@/components/ui/PixelInput'
import { PixelSelect } from '@/components/ui/PixelSelect'
import { useGame } from './GameProvider'
import { PageHeader } from './PageHeader'
import { useConfirm } from './ConfirmDialog'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { EVENT_KIND_LABEL, MONTHS, WEEKDAYS, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Agenda, CalendarMonth } from '@/lib/game/types'

const pad = (n: number) => String(n).padStart(2, '0')

export function ProductivityCalendar() {
  const { state, content, toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const [y0, m0] = state.today.split('-').map(Number)
  const [ym, setYm] = useState({ year: y0, month: m0 })
  const [sel, setSel] = useState(state.today)
  const cal = useAsync<CalendarMonth>(() => gameApi.calendar(ym.year, ym.month))
  const [agenda, setAgenda] = useState<Agenda | null>(null)
  const [form, setForm] = useState({ title: '', kind: 'other', start_time: '', end_time: '' })
  const [msg, setMsg] = useState('')

  useEffect(() => { void cal.reload() }, [ym.year, ym.month]) // eslint-disable-line react-hooks/exhaustive-deps
  const loadAgenda = () => gameApi.agenda(sel).then(setAgenda).catch((e) => setMsg(e instanceof Error ? e.message : 'Gagal memuat agenda.'))
  useEffect(() => { void loadAgenda() }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps

  const shift = (d: number) => {
    const t = ym.month - 1 + d
    setYm({ year: ym.year + Math.floor(t / 12), month: ((t % 12) + 12) % 12 + 1 })
  }
  const first = new Date(ym.year, ym.month - 1, 1)
  const lead = (first.getDay() + 6) % 7
  const dim = new Date(ym.year, ym.month, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)]
  const iso = (d: number) => `${ym.year}-${pad(ym.month)}-${pad(d)}`
  const evCount = (d: number) => (cal.data?.events ?? []).filter((e) => e.date === iso(d)).length

  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('')
    try {
      await gameApi.createEvent({ title: form.title.trim(), kind: form.kind, date: sel, start_time: form.start_time || null, end_time: form.end_time || null })
      setForm({ title: '', kind: 'other', start_time: '', end_time: '' })
      await Promise.all([cal.reload(), loadAgenda()]); toast('Acara ditambahkan')
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal menambah acara.') }
  }
  const toggle = async (id: string) => {
    setMsg('')
    try { await gameApi.toggleEvent(id); await Promise.all([cal.reload(), loadAgenda()]) }
    catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal memperbarui acara.') }
  }
  const del = async (id: string, title: string) => {
    if (!(await confirm({ title: 'Hapus acara ini?', body: `"${title}" akan dihapus dari kalendermu.`, confirmLabel: 'Hapus', danger: true }))) return
    setMsg('')
    try { await gameApi.deleteEvent(id); await Promise.all([cal.reload(), loadAgenda()]); toast('Acara dihapus') }
    catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal menghapus acara.') }
  }

  return (
    <div className="space-y-5">
      <PageHeader icon="calendar" kicker="Utama" title="Kalender & Agenda" subtitle="Jadwal interview, deadline, dan jejak quest harianmu." />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <PixelPanel padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <PixelButton size="sm" variant="ghost" className="min-w-touch-sm max-lg:min-w-touch" onClick={() => shift(-1)} aria-label="Bulan sebelumnya">◀</PixelButton>
            <h2 className="font-body font-semibold text-label-lg text-pixel-text" aria-live="polite">{MONTHS[ym.month - 1]} {ym.year}</h2>
            <PixelButton size="sm" variant="ghost" className="min-w-touch-sm max-lg:min-w-touch" onClick={() => shift(1)} aria-label="Bulan berikutnya">▶</PixelButton>
          </div>
          <div role="grid" aria-label={`Kalender ${MONTHS[ym.month - 1]} ${ym.year}`} className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((w) => <div key={w} role="columnheader" className="font-body font-semibold text-label text-pixel-muted text-center py-1">{w}</div>)}
            {cells.map((d, i) => {
              if (d === null) return <div key={`e${i}`} role="gridcell" aria-hidden />
              const info = cal.data?.days[iso(d)]
              const on = sel === iso(d)
              const today = iso(d) === state.today
              return (
                <button key={d} role="gridcell" type="button" aria-selected={on} aria-current={today ? 'date' : undefined}
                  aria-label={`${d} ${MONTHS[ym.month - 1]}: ${info?.quests ?? 0} quest, ${evCount(d)} acara${info?.journal ? ', ada jurnal' : ''}${info?.rest ? ', hari istirahat' : ''}`}
                  onClick={() => setSel(iso(d))}
                  className={cn('aspect-square min-h-[2.75rem] border-2 p-1 text-left flex flex-col justify-between',
                    on ? 'border-pixel-gold bg-pixel-panel-hover' : 'border-pixel-border', today && 'ring-2 ring-pixel-blue ring-offset-1 ring-offset-pixel-bg')}>
                  <span className="font-body font-semibold text-label text-pixel-text">{d}</span>
                  <span className="flex flex-wrap gap-0.5 items-center" aria-hidden>
                    {info && info.quests > 0 && <span className="font-body font-semibold text-label text-pixel-green">⚔{info.quests}</span>}
                    {evCount(d) > 0 && <span className="w-1.5 h-1.5 bg-pixel-blue" />}
                    {info?.journal && <span className="w-1.5 h-1.5 bg-pixel-gold" />}
                    {info?.rest && <span className="font-body font-semibold text-label text-pixel-muted">☾</span>}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="font-body text-xs text-pixel-muted">⚔ quest selesai · <span className="text-pixel-blue">■</span> acara · <span className="text-pixel-gold">■</span> jurnal · ☾ hari istirahat</p>
          {cal.error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{cal.error}</p>}
        </PixelPanel>

        <PixelPanel padding="md" className="space-y-4">
          <h2 className="font-body font-semibold text-label-lg text-pixel-text">{fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          {agenda && (
            <>
              <section aria-label="Acara">
                <h3 className="font-body font-semibold text-label text-pixel-muted mb-1.5">ACARA</h3>
                {agenda.events.length === 0 ? <p className="font-body text-sm text-pixel-muted">Tidak ada acara.</p> : (
                  <ul className="space-y-1.5">
                    {agenda.events.map((e) => (
                      <li key={e.id} className="flex items-center gap-2 border-2 border-pixel-border p-2">
                        <input type="checkbox" checked={e.done} onChange={() => toggle(e.id)} aria-label={`Tandai selesai: ${e.title}`} className="w-5 h-5 accent-yellow-400 shrink-0 m-2.5 max-lg:m-3" />
                        <div className="min-w-0 flex-1">
                          <p className={cn('font-body text-sm', e.done && 'line-through text-pixel-muted')}>{e.title}</p>
                          <p className="font-body font-semibold text-label text-pixel-muted">{EVENT_KIND_LABEL[e.kind] ?? e.kind}{e.start_time ? ` · ${e.start_time}${e.end_time ? `–${e.end_time}` : ''}` : ''}</p>
                        </div>
                        <PixelButton size="sm" variant="ghost" onClick={() => del(e.id, e.title)} aria-label={`Hapus ${e.title}`}>✕</PixelButton>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-label="Quest selesai">
                <h3 className="font-body font-semibold text-label text-pixel-muted mb-1.5">QUEST SELESAI</h3>
                {agenda.quests.length === 0 ? <p className="font-body text-sm text-pixel-muted">Belum ada quest tercatat di hari ini.</p> : (
                  <ul className="space-y-1">{agenda.quests.map((q, i) => <li key={i} className="font-body text-sm">⚔ {q.title} <span className="text-pixel-gold">+{q.xp} XP</span></li>)}</ul>
                )}
              </section>
              {agenda.journal && <section aria-label="Jurnal"><h3 className="font-body font-semibold text-label text-pixel-muted mb-1.5">JURNAL</h3><p className="font-body text-sm text-pixel-muted whitespace-pre-wrap">{agenda.journal.body}</p></section>}
            </>
          )}
          <form onSubmit={add} className="space-y-2 border-t-2 border-pixel-border pt-3">
            <h3 className="font-body font-semibold text-label text-pixel-muted">TAMBAH ACARA</h3>
            <PixelInput label="Judul" value={form.title} maxLength={150} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <PixelSelect label="Jenis" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}
              options={content.event_kinds.map((k) => ({ value: k, label: EVENT_KIND_LABEL[k] ?? k }))} />
            <div className="grid grid-cols-2 gap-2">
              <PixelInput label="Mulai" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
              <PixelInput label="Selesai" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
            </div>
            {msg && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</p>}
            <PixelButton type="submit" size="sm" variant="primary" disabled={!form.title.trim()}>Simpan Acara</PixelButton>
          </form>
        </PixelPanel>
      </div>
      {dialog}
    </div>
  )
}
