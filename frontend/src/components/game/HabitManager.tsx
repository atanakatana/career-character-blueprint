'use client'

import { useState } from 'react'
import { gameApi } from '@/lib/game/api'
import { CATEGORY_META, DIFFICULTY_LABEL, WEEKDAYS } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Category, Difficulty, Habit, Recurrence } from '@/lib/game/types'
import { GameButton, GameInput, GamePanel, GameSelect, Kicker } from './ui'
import { useGame } from './GameProvider'
import { useConfirm } from './ConfirmDialog'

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

  // Mk42 "add your own quest" block (reluma-quest.css .r37-custom).
  return (
    <GamePanel as="section" padding="lg" aria-labelledby="hb-title" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Kicker>Quest buatanmu</Kicker>
          <h2 id="hb-title" className="mt-1 font-pixel text-[24px] font-semibold leading-tight text-white sm:text-[27px]">Kebiasaan &amp; quest buatanmu</h2>
          <p className="mt-1 font-body text-[13px] text-lq-body">{habits.length}/{max} aktif · hadiah dibatasi agar adil (XP berdasarkan durasi &amp; kesulitan).</p>
        </div>
        <GameButton size="sm" variant={open ? 'ghost' : 'alt'} className="flex-none" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Tutup' : '+ Tambah'}
        </GameButton>
      </div>

      {open && (
        <form onSubmit={save} className="space-y-4 border-t border-[#40506A] pt-5">
          <GameInput label="Judul" value={title} maxLength={70} maxCount={70} onChange={(e) => setTitle(e.target.value)} required minLength={3} />
          <GameInput label="Instruksi (opsional)" value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <GameSelect label="Kategori" value={category} onChange={(e) => setCategory(e.target.value as Category)}
              options={(Object.keys(CATEGORY_META) as Category[]).map((c) => ({ value: c, label: CATEGORY_META[c].label }))} />
            <GameSelect label="Kesulitan" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              options={(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))} />
            <GameInput id="hb-min" label="Perkiraan menit" type="number" min={1} max={240} value={minutes}
              onChange={(e) => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))} />
            <GameSelect label="Jadwal" value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)} options={RECURRENCE} />
          </div>
          {recurrence === 'weekdays' && (
            <div role="group" aria-label="Pilih hari" className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d, i) => (
                <button key={d} type="button" aria-pressed={days.includes(i)}
                  onClick={() => setDays((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
                  className={cn('min-h-11 min-[1000px]:min-h-10 min-w-11 border-2 px-3 font-body text-sm font-semibold',
                    days.includes(i) ? 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg' : 'border-pixel-border bg-lq-inner text-lq-meta hover:border-lq-line')}>{d}</button>
              ))}
            </div>
          )}
          {error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{error}</p>}
          <GameButton type="submit" disabled={busy || title.trim().length < 3 || (recurrence === 'weekdays' && !days.length)}>
            {busy ? 'Menyimpan…' : 'Simpan Quest'}
          </GameButton>
        </form>
      )}
      {!open && error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{error}</p>}

      {habits.length === 0 ? (
        <p className="border-2 border-dashed border-[#3D506B] bg-[#142030] px-4 py-5 font-body text-sm text-[#BCC9DC]">Belum ada. Buat kebiasaan harian atau mingguan yang ingin kamu bangun.</p>
      ) : (
        <ul className="space-y-2">
          {habits.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 border-2 border-pixel-border bg-lq-inner p-3">
              <div className="min-w-0">
                <p className="truncate font-body text-sm font-semibold text-white">{h.title}</p>
                <p className="font-body text-xs text-lq-body">
                  <span style={{ color: CATEGORY_META[h.category].color }}>{CATEGORY_META[h.category].label}</span> · {RECURRENCE.find((r) => r.value === h.recurrence)?.label}
                  {h.recurrence === 'weekdays' && ` (${h.weekdays.map((d) => WEEKDAYS[d]).join(', ')})`} · {h.completions_30d}× dalam 30 hari
                </p>
              </div>
              <GameButton size="sm" variant="ghost" className="flex-none" onClick={() => archive(h)} aria-label={`Arsipkan ${h.title}`}>Arsipkan</GameButton>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </GamePanel>
  )
}
