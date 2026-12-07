'use client'

import { useEffect, useRef, useState } from 'react'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, fmtDate, localIso } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { TimelineItem } from '@/lib/game/types'
import { GameButton, GameInput, GamePanel, GameSelect, GameTextarea, Kicker } from './ui'
import { useConfirm } from './ConfirmDialog'

// Mood stays Ata's 1–5 scale (stored as a number 1..5 by the API); only the control changed from
// emoji buttons to a labelled dropdown. See INTEGRATION_PLAN_V2 §8 D1.
const MOODS = [['😞', 'Berat'], ['😕', 'Kurang baik'], ['😐', 'Biasa'], ['🙂', 'Baik'], ['😄', 'Sangat baik']]
const MOOD_OPTIONS = [{ value: '', label: 'Tidak dipilih' }, ...MOODS.map(([e, label], i) => ({ value: String(i + 1), label: `${e} ${label}` }))]
const TYPE_LABEL: Record<TimelineItem['type'], string> = { quest: '⚔ Quest', journal: '❖ Jurnal', boss: '☠ Boss', achievement: '★ Pencapaian', job: '▦ Lamaran' }
const TYPE_COLOR: Record<TimelineItem['type'], string> = { quest: '#F5C542', journal: '#4DA6FF', boss: '#FF6B6B', achievement: '#5CE27A', job: '#B98CFF' }

/** Activity history is folded: the latest few first, then 10 more per click (or all), so the page stays short. */
const TL_FIRST = 5
const TL_STEP = 10
/** The server's maximum page; loaded once and revealed in steps (lib/game/api.ts stays untouched). */
const TL_LOAD = 100

export function JournalEditor() {
  const { state, toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const [day, setDay] = useState(state.today)
  const [body, setBody] = useState('')
  const [mood, setMood] = useState<number | null>(null)
  const [saved, setSaved] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const timeline = useAsync(() => gameApi.timeline(TL_LOAD))
  const [shown, setShown] = useState(TL_FIRST)
  const tlHead = useRef<HTMLHeadingElement>(null)
  const entries = useAsync(() => gameApi.journal())

  useEffect(() => {
    let live = true
    gameApi.journalDay(day).then(({ entry }) => {
      if (!live) return
      setBody(entry?.body ?? ''); setMood(entry?.mood ?? null); setSaved(!!entry); setMsg('')
    }).catch((e) => live && setMsg(e instanceof Error ? e.message : 'Gagal memuat.'))
    return () => { live = false }
  }, [day])

  const save = async () => {
    setBusy(true); setMsg('')
    try {
      await gameApi.saveJournal(day, body.trim(), mood)
      setSaved(true); toast(saved ? 'Catatan diperbarui' : 'Catatan tersimpan'); void timeline.reload(); void entries.reload()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal menyimpan.') }
    finally { setBusy(false) }
  }
  const remove = async () => {
    if (!(await confirm({ title: 'Hapus catatan ini?', body: `Catatan tanggal ${fmtDate(day, { day: 'numeric', month: 'long' })} akan dihapus dan tidak bisa dikembalikan.`, confirmLabel: 'Hapus', danger: true }))) return
    try { await gameApi.deleteJournal(day); setBody(''); setMood(null); setSaved(false); toast('Catatan dihapus'); void timeline.reload(); void entries.reload() }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal menghapus.') }
  }

  const recent = entries.data?.items ?? []
  return (
    <div className="space-y-6">
      <header>
        <Kicker>Utama · Jurnal</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Jurnal</h1>
        <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Catat refleksi harianmu. Satu kalimat pun cukup. Menulis jurnal tidak memberi XP — ini ruang untukmu.</p>
      </header>

      {/* Editor + recent entries side by side on wide screens (Mk42 reluma-theme.css .r35-diary-layout) */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <GamePanel as="section" padding="lg" aria-labelledby="j-editor-title" className="space-y-5">
          <h2 id="j-editor-title" className="font-pixel text-[24px] font-semibold leading-tight text-white sm:text-[27px]">
            {day === state.today ? 'Catatan hari ini' : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-end gap-2">
              <GameInput id="j-date" label="Tanggal" type="date" value={day} max={state.today} onChange={(e) => e.target.value && setDay(e.target.value)} />
              {day !== state.today && <GameButton size="sm" variant="ghost" className="mb-[3px] flex-none" onClick={() => setDay(state.today)}>Hari ini</GameButton>}
            </div>
            <GameSelect label="Suasana hati" placeholder={null} options={MOOD_OPTIONS}
              value={mood === null ? '' : String(mood)} onChange={(e) => setMood(e.target.value ? Number(e.target.value) : null)} />
          </div>
          <GameTextarea label="Refleksi" rows={6} value={body} maxLength={4000} maxCount={4000} onChange={(e) => setBody(e.target.value)}
            placeholder="Apa yang berjalan baik? Apa yang kamu pelajari? Apa langkah kecil berikutnya?" />
          <div className="flex flex-wrap items-center gap-3">
            <GameButton disabled={busy || !body.trim()} onClick={save}>{busy ? 'Menyimpan…' : saved ? 'Perbarui' : 'Simpan'}</GameButton>
            {saved && <GameButton variant="ghost" onClick={remove}>Hapus</GameButton>}
            {msg && <span role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</span>}
          </div>
        </GamePanel>

        <GamePanel as="section" padding="lg" aria-labelledby="j-recent-title" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="j-recent-title" className="font-pixel text-[24px] font-semibold leading-tight text-white">Catatan terbaru</h2>
            {recent.length > 0 && <span className="font-body text-xs text-lq-label">{Math.min(8, recent.length)} terakhir</span>}
          </div>
          {recent.length === 0 ? (
            <div className="border-2 border-dashed border-[#3D506B] bg-[#142030] px-4 py-6">
              <strong className="block font-pixel text-xl text-pixel-gold">Belum ada catatan</strong>
              <p className="mt-1 font-body text-sm leading-relaxed text-[#BCC9DC]">Catatan yang kamu simpan akan muncul di sini. Klik salah satunya untuk membuka lagi.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {recent.slice(0, 8).map((e) => (
                <li key={e.date}>
                  <button type="button" onClick={() => setDay(e.date)} aria-current={e.date === day ? 'date' : undefined}
                    className={cn('w-full border-2 px-3.5 py-3 text-left hover:border-lq-line',
                      e.date === day ? 'border-pixel-gold bg-pixel-panel-hover' : 'border-pixel-border bg-lq-inner')}>
                    <span className="flex items-center justify-between gap-2 font-body text-[13px] font-bold text-pixel-gold">
                      <span>{fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                      {e.mood ? <span className="font-semibold text-lq-meta">{MOODS[e.mood - 1][0]} {MOODS[e.mood - 1][1]}</span> : null}
                    </span>
                    <span className="mt-1 line-clamp-2 block font-body text-sm leading-relaxed text-lq-body">{e.body}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </GamePanel>
      </div>

      {/* Activity history: readable type sizes and spacing; structure unchanged (INTEGRATION_PLAN_V2 §8 D4). */}
      <GamePanel as="section" padding="lg" aria-labelledby="j-timeline-title" className="space-y-4">
        <h2 id="j-timeline-title" ref={tlHead} tabIndex={-1} className="scroll-mt-24 outline-none font-pixel text-[24px] font-semibold leading-tight text-white sm:text-[27px]">Riwayat aktivitas</h2>
        {timeline.loading && !timeline.data && <p role="status" className="font-body text-sm text-lq-label">Memuat…</p>}
        {timeline.data && timeline.data.items.length === 0 && <p className="font-body text-sm text-lq-body">Belum ada aktivitas. Selesaikan quest pertamamu untuk memulai catatan ini.</p>}
        <ol className="space-y-3">
          {(timeline.data?.items ?? []).slice(0, shown).map((t, i) => (
            <li key={`${t.at}-${i}`} className="border-2 border-l-4 border-pixel-border bg-lq-inner px-4 py-3" style={{ borderLeftColor: TYPE_COLOR[t.type] }}>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-xs font-semibold text-lq-label">
                <span style={{ color: TYPE_COLOR[t.type] }}>{TYPE_LABEL[t.type]}</span>
                <span aria-hidden="true">·</span>
                <span>{fmtDate(t.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                {t.category && <span className="border border-current px-1.5 font-bold" style={{ color: CATEGORY_META[t.category].color }}>{CATEGORY_META[t.category].label}</span>}
              </p>
              <p className="mt-1 font-body text-[15px] font-semibold leading-snug text-white">
                {t.title}{t.crit ? ' ✦' : ''}{t.xp ? <span className="ml-1 font-bold text-pixel-gold">+{t.xp} XP</span> : null}
              </p>
              {t.detail && <p className="mt-1 whitespace-pre-wrap break-words font-body text-sm leading-relaxed text-lq-body">{t.detail}</p>}
            </li>
          ))}
        </ol>
        {(() => {
          const total = timeline.data?.items.length ?? 0
          if (total <= TL_FIRST) return null
          const visible = Math.min(shown, total)
          const left = total - visible
          return (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-pixel-border pt-4">
              <p className="mr-auto font-body text-xs text-lq-label" aria-live="polite">
                Menampilkan {visible} dari {total}{total >= TL_LOAD ? ' aktivitas terakhir' : ' aktivitas'}
              </p>
              {left > 0 && (
                <>
                  <GameButton size="sm" variant="alt" onClick={() => setShown(visible + TL_STEP)}>Tampilkan {Math.min(TL_STEP, left)} lagi</GameButton>
                  {left > TL_STEP && <GameButton size="sm" variant="ghost" onClick={() => setShown(total)}>Semua ({total})</GameButton>}
                </>
              )}
              {visible > TL_FIRST && (
                <GameButton size="sm" variant="ghost" onClick={() => {
                  setShown(TL_FIRST)
                  // Back to the section heading, as the achievements fold does.
                  tlHead.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
                  tlHead.current?.focus({ preventScroll: true })
                }}>Ringkas</GameButton>
              )}
            </div>
          )
        })()}
      </GamePanel>
      <span className="sr-only">{localIso(new Date())}</span>
      {dialog}
    </div>
  )
}
