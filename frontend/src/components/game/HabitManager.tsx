'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelInput } from '@/components/ui/PixelInput'
import { PixelSelect } from '@/components/ui/PixelSelect'
import { useGame } from './GameProvider'
import { useConfirm } from './ConfirmDialog'
import { gameApi } from '@/lib/game/api'
import { CATEGORY_META, DIFFICULTY_LABEL, WEEKDAYS } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Category, Difficulty, Habit, Recurrence } from '@/lib/game/types'

const RECURRENCE: { value: Recurrence; label: string }[] = [
  { value: 'daily', label: 'Setiap hari' }, { value: 'weekdays', label: 'Hari tertentu' },
  { value: 'weekly', label: 'Sekali seminggu' }, { value: 'once', label: 'Sekali saja' },
]

/** Create, review and archive custom quests / recurring habits. */
export function HabitManager({ habits, max, onChange }: {
  habits: Habit[]; max: number; onChange: (h: Habit[]) => void
}) {
  const { toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('productivity')
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [minutes, setMinutes] = useState(20)
  const [recurrence, setRecurrence] = useState<Recurrence>('daily')
  const [days, setDays] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const res = await gameApi.createHabit({
        title: title.trim(), description: description.trim() || undefined, category, difficulty, minutes, recurrence,
        weekdays: recurrence === 'weekdays' ? days : undefined,
      })
      onChange(res.habits)
      setTitle(''); setDescription(''); setOpen(false); toast('Quest buatanmu ditambahkan')
    } catch (err) { setError(err instanceof Error ? err.message : 'Gagal menyimpan.') }
    finally { setBusy(false) }
  }

  const archive = async (h: Habit) => {
    if (!(await confirm({ title: `Arsipkan "${h.title}"?`, body: 'Quest ini tidak muncul lagi di papan. Riwayatmu tetap tersimpan.', confirmLabel: 'Arsipkan', danger: true }))) return
    try { onChange((await gameApi.archiveHabit(h.id)).habits); toast('Quest diarsipkan') } catch (err) { setError(err instanceof Error ? err.message : 'Gagal mengarsipkan.') }
  }

  const inp = 'pixel-input'
  return (
    <PixelPanel padding="md" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-body font-semibold text-label-lg text-pixel-text">Kebiasaan &amp; quest buatanmu</h2>
          <p className="font-body text-xs text-pixel-muted mt-1">{habits.length}/{max} aktif · hadiah dibatasi agar adil (XP berdasarkan durasi &amp; kesulitan).</p>
        </div>
        <PixelButton size="sm" variant={open ? 'ghost' : 'secondary'} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Tutup' : '+ Tambah'}
        </PixelButton>
      </div>

      {open && (
        <form onSubmit={save} className="space-y-3 pixel-panel-subtle p-4">
          <PixelInput label="Judul" value={title} maxLength={70} maxCount={70} onChange={(e) => setTitle(e.target.value)} required minLength={3} />
          <PixelInput label="Instruksi (opsional)" value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid sm:grid-cols-2 gap-3">
            <PixelSelect label="Kategori" value={category} onChange={(e) => setCategory(e.target.value as Category)}
              options={(Object.keys(CATEGORY_META) as Category[]).map((c) => ({ value: c, label: CATEGORY_META[c].label }))} />
            <PixelSelect label="Kesulitan" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              options={(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))} />
            <div>
              <label htmlFor="hb-min" className="block font-body font-semibold text-label text-pixel-muted uppercase tracking-widest mb-1.5">Perkiraan menit</label>
              <input id="hb-min" type="number" min={1} max={240} className={inp} value={minutes}
                onChange={(e) => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))} />
            </div>
            <PixelSelect label="Jadwal" value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)} options={RECURRENCE} />
          </div>
          {recurrence === 'weekdays' && (
            <div role="group" aria-label="Pilih hari" className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d, i) => (
                <button key={d} type="button" aria-pressed={days.includes(i)}
                  onClick={() => setDays((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
                  className={cn('px-3 py-2 min-h-touch-sm max-lg:min-h-touch border-2 font-body font-semibold text-label', days.includes(i) ? 'border-pixel-gold text-pixel-gold' : 'border-pixel-border text-pixel-muted')}>{d}</button>
              ))}
            </div>
          )}
          {error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{error}</p>}
          <PixelButton type="submit" variant="primary" size="sm" disabled={busy || title.trim().length < 3 || (recurrence === 'weekdays' && !days.length)}>
            {busy ? 'Menyimpan…' : 'Simpan Quest'}
          </PixelButton>
        </form>
      )}
      {!open && error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{error}</p>}

      {habits.length === 0 ? (
        <p className="font-body text-sm text-pixel-muted">Belum ada. Buat kebiasaan harian atau mingguan yang ingin kamu bangun.</p>
      ) : (
        <ul className="space-y-2">
          {habits.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 border-2 border-pixel-border p-3">
              <div className="min-w-0">
                <p className="font-body font-semibold text-label text-pixel-text truncate">{h.title}</p>
                <p className="font-body text-xs text-pixel-muted">
                  {CATEGORY_META[h.category].label} · {RECURRENCE.find((r) => r.value === h.recurrence)?.label}
                  {h.recurrence === 'weekdays' && ` (${h.weekdays.map((d) => WEEKDAYS[d]).join(', ')})`} · {h.completions_30d}× dalam 30 hari
                </p>
              </div>
              <PixelButton size="sm" variant="ghost" onClick={() => archive(h)} aria-label={`Arsipkan ${h.title}`}>Arsipkan</PixelButton>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </PixelPanel>
  )
}
