'use client'

import { useEffect, useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelTextarea } from '@/components/ui/PixelTextarea'
import { useGame } from './GameProvider'
import { PageHeader } from './PageHeader'
import { useConfirm } from './ConfirmDialog'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, fmtDate, localIso } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { TimelineItem } from '@/lib/game/types'
import { PixelLoader } from '@/components/ui/PixelLoader'

const MOODS = [['😞', 'Berat'], ['😕', 'Kurang baik'], ['😐', 'Biasa'], ['🙂', 'Baik'], ['😄', 'Sangat baik']]
const TYPE_LABEL: Record<TimelineItem['type'], string> = { quest: '⚔ Quest', journal: '❖ Jurnal', boss: '☠ Boss', achievement: '★ Pencapaian', job: '▦ Lamaran' }

export function JournalEditor() {
  const { state, toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const [day, setDay] = useState(state.today)
  const [body, setBody] = useState('')
  const [mood, setMood] = useState<number | null>(null)
  const [saved, setSaved] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const timeline = useAsync(() => gameApi.timeline(40))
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
    <div className="space-y-5">
      <PageHeader icon="journal" kicker="Utama" title="Jurnal" subtitle="Refleksi singkat tiap hari. Menulis jurnal tidak memberi XP — ini ruang untukmu." />
      <PixelPanel padding="md" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="j-date" className="block font-body font-semibold text-label text-pixel-muted uppercase tracking-widest mb-1.5">Tanggal</label>
            <input id="j-date" type="date" className="pixel-input" value={day} max={state.today} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </div>
          {day !== state.today && <PixelButton size="sm" variant="ghost" onClick={() => setDay(state.today)}>Hari ini</PixelButton>}
        </div>
        <fieldset>
          <legend className="font-body font-semibold text-label text-pixel-muted uppercase tracking-widest mb-2">Suasana hati</legend>
          <div className="flex gap-2">
            {MOODS.map(([e, label], i) => (
              <button key={label} type="button" aria-pressed={mood === i + 1} aria-label={label} title={label} onClick={() => setMood(mood === i + 1 ? null : i + 1)}
                className={cn('w-11 h-11 text-xl border-2', mood === i + 1 ? 'border-pixel-gold bg-pixel-panel-hover' : 'border-pixel-border')}>{e}</button>
            ))}
          </div>
        </fieldset>
        <PixelTextarea label="Refleksi" rows={6} value={body} maxLength={4000} maxCount={4000} onChange={(e) => setBody(e.target.value)}
          placeholder="Apa yang berjalan baik? Apa yang kamu pelajari? Apa langkah kecil berikutnya?" />
        <div className="flex flex-wrap items-center gap-3">
          <PixelButton variant="primary" size="sm" disabled={busy || !body.trim()} onClick={save}>{busy ? 'Menyimpan…' : saved ? 'Perbarui' : 'Simpan'}</PixelButton>
          {saved && <PixelButton variant="ghost" size="sm" onClick={remove}>Hapus</PixelButton>}
          {msg && <span role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</span>}
        </div>
      </PixelPanel>

      {recent.length > 0 && (
        <PixelPanel padding="md" className="space-y-2">
          <h2 className="font-body font-semibold text-label-lg text-pixel-text">Catatan terbaru</h2>
          <ul className="space-y-1">
            {recent.slice(0, 8).map((e) => (
              <li key={e.date}>
                <button type="button" onClick={() => setDay(e.date)} className="w-full text-left border-b border-pixel-border py-2 hover:bg-pixel-panel-hover">
                  <span className="font-body font-semibold text-label text-pixel-gold">{fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })} {e.mood ? MOODS[e.mood - 1][0] : ''}</span>
                  <span className="block font-body text-sm text-pixel-muted truncate">{e.body}</span>
                </button>
              </li>
            ))}
          </ul>
        </PixelPanel>
      )}

      <PixelPanel padding="md" className="space-y-3">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Riwayat aktivitas</h2>
        {timeline.loading && !timeline.data && <PixelLoader label="Memuat…" />}
        {timeline.data && timeline.data.items.length === 0 && <p className="font-body text-sm text-pixel-muted">Belum ada aktivitas. Selesaikan quest pertamamu untuk memulai catatan ini.</p>}
        <ol className="space-y-3">
          {(timeline.data?.items ?? []).map((t, i) => (
            <li key={`${t.at}-${i}`} className="relative border-l-2 border-pixel-border pl-4"><span aria-hidden className="absolute -left-[5px] top-1.5 w-2 h-2" style={{ background: t.category ? CATEGORY_META[t.category].color : '#F5C542' }} />
              <p className="font-body font-semibold text-label text-pixel-muted">{TYPE_LABEL[t.type]} · {fmtDate(t.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              <p className="font-body text-sm text-pixel-text">{t.title}{t.crit ? ' ✦' : ''}{t.xp ? <span className="text-pixel-gold"> +{t.xp} XP</span> : null}</p>
              {t.detail && <p className="font-body text-sm text-pixel-muted whitespace-pre-wrap">{t.detail}</p>}
              {t.category && <p className="font-body font-semibold text-label" style={{ color: CATEGORY_META[t.category].color }}>{CATEGORY_META[t.category].label}</p>}
            </li>
          ))}
        </ol>
      </PixelPanel>
      {dialog}
      <span className="sr-only">{localIso(new Date())}</span>
    </div>
  )
}
