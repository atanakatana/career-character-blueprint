'use client'

import { useEffect, useRef, useState } from 'react'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { EVENT_KIND_LABEL, MONTHS, WEEKDAYS, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Agenda, CalEvent, CalendarMonth } from '@/lib/game/types'
import { GameButton, GameIcon, GameInput, GamePanel, GameSelect, Kicker } from './ui'
import { useConfirm } from './ConfirmDialog'

const pad = (n: number) => String(n).padStart(2, '0')

interface EventDraft { title: string; kind: string; start_time: string; end_time: string }
const EMPTY: EventDraft = { title: '', kind: 'other', start_time: '', end_time: '' }

/** Fields shared by the add and edit forms; `date` is only shown when editing (new events use the selected day). */
function EventFields<T extends EventDraft & { date?: string }>({ value, kinds, onChange }: {
  value: T; kinds: string[]; onChange: (v: T) => void
}) {
  return (
    <>
      <GameInput label="Judul" value={value.title} maxLength={150} required onChange={(e) => onChange({ ...value, title: e.target.value })} />
      <GameSelect label="Jenis" value={value.kind} onChange={(e) => onChange({ ...value, kind: e.target.value })}
        options={kinds.map((k) => ({ value: k, label: EVENT_KIND_LABEL[k] ?? k }))} />
      {value.date !== undefined && (
        <GameInput label="Tanggal" type="date" value={value.date} required onChange={(e) => onChange({ ...value, date: e.target.value })} />
      )}
      <div className="grid grid-cols-2 gap-3">
        <GameInput label="Mulai" type="time" value={value.start_time} onChange={(e) => onChange({ ...value, start_time: e.target.value })} />
        <GameInput label="Selesai" type="time" value={value.end_time} onChange={(e) => onChange({ ...value, end_time: e.target.value })} />
      </div>
    </>
  )
}

/** Edits one event in place. Sends only what changed; notes and the done mark are left alone. */
function EventEditForm({ event, kinds, onSave, onCancel }: {
  event: CalEvent; kinds: string[]
  onSave: (changes: Partial<CalEvent>) => Promise<void>; onCancel: () => void
}) {
  const [draft, setDraft] = useState({
    title: event.title, kind: event.kind, date: event.date, start_time: event.start_time ?? '', end_time: event.end_time ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next = { ...draft, title: draft.title.trim(), start_time: draft.start_time || null, end_time: draft.end_time || null }
    const changes = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== event[k as keyof typeof next])) as Partial<CalEvent>
    setBusy(true); setError('')
    // On success the parent closes (unmounts) this form.
    try { await onSave(changes) }
    catch (err) { setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.'); setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-3" aria-label={`Edit acara ${event.title}`}>
      <h4 ref={heading} tabIndex={-1} className="font-body text-sm font-bold text-pixel-gold focus:outline-none">Edit acara</h4>
      <EventFields value={draft} kinds={kinds} onChange={setDraft} />
      {error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <GameButton type="submit" disabled={busy || !draft.title.trim() || !draft.date}>{busy ? 'Menyimpan…' : 'Simpan Perubahan'}</GameButton>
        <GameButton variant="ghost" disabled={busy} onClick={onCancel}>Batal</GameButton>
      </div>
    </form>
  )
}

export function ProductivityCalendar() {
  const { state, content, toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const [y0, m0] = state.today.split('-').map(Number)
  const [ym, setYm] = useState({ year: y0, month: m0 })
  const [sel, setSel] = useState(state.today)
  const cal = useAsync<CalendarMonth>(() => gameApi.calendar(ym.year, ym.month))
  const [agenda, setAgenda] = useState<Agenda | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState<string | null>(null) // id of the event being edited
  const dayHeading = useRef<HTMLHeadingElement>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => { void cal.reload() }, [ym.year, ym.month]) // eslint-disable-line react-hooks/exhaustive-deps
  const loadAgenda = () => gameApi.agenda(sel).then(setAgenda).catch((e) => setMsg(e instanceof Error ? e.message : 'Gagal memuat agenda.'))
  useEffect(() => { setEditing(null); void loadAgenda() }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps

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
      setForm(EMPTY)
      await Promise.all([cal.reload(), loadAgenda()]); toast('Acara ditambahkan')
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal menambah acara.') }
  }
  // The edit form replaces the row's buttons, so on closing focus goes back to that row (or to the day, if the event left it).
  const closeEdit = (id: string) => {
    setEditing(null)
    setTimeout(() => (document.getElementById(`ev-edit-${id}`) ?? dayHeading.current)?.focus())
  }
  const saveEdit = async (ev: CalEvent, changes: Partial<CalEvent>) => {
    if (Object.keys(changes).length) {
      await gameApi.updateEvent(ev.id, changes)
      await Promise.all([cal.reload(), loadAgenda()])
      toast(changes.date ? `Acara dipindah ke ${fmtDate(changes.date, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Perubahan acara disimpan')
    }
    closeEdit(ev.id)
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

  const sectionTitle = 'mb-2 font-body text-xs font-bold uppercase tracking-[1.4px] text-lq-label'
  return (
    <div className="space-y-6">
      <header>
        <Kicker>Utama · Kalender</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Kalender &amp; Agenda</h1>
        <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Interview, deadline, tagihan: catat di sini supaya tidak perlu diingat-ingat.</p>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <GamePanel as="section" padding="lg" aria-label="Kalender bulanan" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <GameButton size="sm" variant="ghost" className="w-11 px-0" onClick={() => shift(-1)} aria-label="Bulan sebelumnya">
              <GameIcon name="arrow" className="rotate-180" />
            </GameButton>
            <h2 className="font-pixel text-[22px] font-semibold text-white sm:text-[24px]" aria-live="polite">{MONTHS[ym.month - 1]} {ym.year}</h2>
            <GameButton size="sm" variant="ghost" className="w-11 px-0" onClick={() => shift(1)} aria-label="Bulan berikutnya">
              <GameIcon name="arrow" />
            </GameButton>
          </div>
          <div role="grid" aria-label={`Kalender ${MONTHS[ym.month - 1]} ${ym.year}`} className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {WEEKDAYS.map((w) => <div key={w} role="columnheader" className="py-1 text-center font-body text-xs font-bold uppercase text-lq-label">{w}</div>)}
            {cells.map((d, i) => {
              if (d === null) return <div key={`e${i}`} role="gridcell" aria-hidden />
              const info = cal.data?.days[iso(d)]
              const on = sel === iso(d)
              const today = iso(d) === state.today
              return (
                <button key={d} role="gridcell" type="button" aria-selected={on} aria-current={today ? 'date' : undefined}
                  aria-label={`${d} ${MONTHS[ym.month - 1]}: ${info?.quests ?? 0} quest, ${evCount(d)} acara${info?.journal ? ', ada jurnal' : ''}${info?.rest ? ', hari istirahat' : ''}`}
                  onClick={() => setSel(iso(d))}
                  className={cn('flex aspect-square min-h-[2.75rem] min-w-0 flex-col justify-between border-2 p-1 text-left sm:p-1.5',
                    on ? 'border-pixel-gold bg-pixel-panel-hover' : 'border-pixel-border bg-lq-inner hover:border-lq-line',
                    today && 'outline outline-2 -outline-offset-4 outline-pixel-blue')}>
                  <span className={cn('font-body text-[13px] font-bold leading-none sm:text-sm', today ? 'text-pixel-blue' : 'text-pixel-text')}>{d}</span>
                  <span className="flex flex-wrap items-center gap-0.5 sm:gap-1" aria-hidden>
                    {info && info.quests > 0 && <span className="font-body text-xs font-bold leading-none text-pixel-green">⚔{info.quests}</span>}
                    {evCount(d) > 0 && <span className="h-1.5 w-1.5 bg-pixel-blue sm:h-2 sm:w-2" />}
                    {info?.journal && <span className="h-1.5 w-1.5 bg-pixel-gold sm:h-2 sm:w-2" />}
                    {info?.rest && <span className="font-body text-xs leading-none text-lq-meta">☾</span>}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="flex flex-wrap gap-x-3 gap-y-1 font-body text-xs text-lq-label">
            <span><span className="font-bold text-pixel-green">⚔</span> quest selesai</span>
            <span><span className="text-pixel-blue">■</span> acara</span>
            <span><span className="text-pixel-gold">■</span> jurnal</span>
            <span>☾ hari istirahat</span>
          </p>
          {cal.error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{cal.error}</p>}
        </GamePanel>

        <GamePanel as="section" padding="lg" aria-label="Agenda hari terpilih" className="space-y-5">
          <div>
            <Kicker>{sel === state.today ? 'Hari ini' : 'Agenda'}</Kicker>
            <h2 ref={dayHeading} tabIndex={-1} className="mt-1 font-pixel text-[22px] font-semibold leading-tight text-white focus:outline-none sm:text-[24px]">{fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          </div>
          {agenda && (
            <>
              <section aria-label="Acara">
                <h3 className={sectionTitle}>Acara</h3>
                {agenda.events.length === 0 ? <p className="font-body text-sm text-lq-body">Tidak ada acara.</p> : (
                  <ul className="space-y-2">
                    {agenda.events.map((e) => editing === e.id ? (
                      <li key={e.id} className="border-2 border-pixel-gold-dark bg-lq-inner p-3">
                        <EventEditForm event={e} kinds={content.event_kinds} onSave={(c) => saveEdit(e, c)} onCancel={() => closeEdit(e.id)} />
                      </li>
                    ) : (
                      <li key={e.id} className="flex items-center gap-1 border-2 border-pixel-border bg-lq-inner py-1 pl-1 pr-1.5">
                        <label className="grid h-11 w-11 flex-none cursor-pointer place-items-center min-[1000px]:h-10 min-[1000px]:w-10">
                          <input type="checkbox" checked={e.done} onChange={() => toggle(e.id)} aria-label={`Tandai selesai: ${e.title}`} className="h-5 w-5 cursor-pointer [accent-color:#F5C542]" />
                        </label>
                        <div className="min-w-0 flex-1">
                          <p className={cn('break-words font-body text-sm font-semibold', e.done ? 'text-pixel-muted line-through' : 'text-white')}>{e.title}</p>
                          <p className="font-body text-xs text-lq-label">{EVENT_KIND_LABEL[e.kind] ?? e.kind}{e.start_time ? ` · ${e.start_time}${e.end_time ? `–${e.end_time}` : ''}` : ''}</p>
                        </div>
                        <GameButton id={`ev-edit-${e.id}`} size="sm" variant="ghost" className="mr-1.5 flex-none" onClick={() => { setMsg(''); setEditing(e.id) }} aria-label={`Edit ${e.title}`}>Edit</GameButton>
                        <GameButton size="sm" variant="ghost" className="w-11 flex-none px-0 min-[1000px]:w-10" onClick={() => del(e.id, e.title)} aria-label={`Hapus ${e.title}`}>
                          <GameIcon name="close" />
                        </GameButton>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-label="Quest selesai">
                <h3 className={sectionTitle}>Quest selesai</h3>
                {agenda.quests.length === 0 ? <p className="font-body text-sm text-lq-body">Belum ada quest tercatat di hari ini.</p> : (
                  <ul className="space-y-1.5">{agenda.quests.map((q, i) => <li key={i} className="font-body text-sm text-pixel-text">⚔ {q.title} <span className="font-bold text-pixel-gold">+{q.xp} XP</span></li>)}</ul>
                )}
              </section>
              {agenda.journal && (
                <section aria-label="Jurnal">
                  <h3 className={sectionTitle}>Jurnal</h3>
                  <p className="whitespace-pre-wrap break-words border-l-4 border-pixel-blue pl-3 font-body text-sm leading-relaxed text-lq-body">{agenda.journal.body}</p>
                </section>
              )}
            </>
          )}
          {/* Hidden while an event is being edited, so there is only one form with these fields; the draft is kept. */}
          <form onSubmit={add} hidden={editing !== null} className="space-y-3 border-t-2 border-pixel-border pt-4">
            <h3 className={sectionTitle}>Tambah acara</h3>
            <EventFields value={form} kinds={content.event_kinds} onChange={setForm} />
            {msg && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</p>}
            <GameButton type="submit" disabled={!form.title.trim()}>Simpan Acara</GameButton>
          </form>
        </GamePanel>
      </div>
      {dialog}
    </div>
  )
}
