'use client'

import { useState } from 'react'
import { Modal } from './Modal'
import { CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/game/ui'
import type { Quest } from '@/lib/game/types'
import { GameButton, GameTextarea, Kicker } from './ui'

const MIN = 15

/** Read the instructions → do the real-world task → write evidence → claim. */
export function QuestDetailModal({ quest, onClose, onSubmit }: {
  quest: Quest; onClose: () => void; onSubmit: (evidence: string) => Promise<void>
}) {
  const [evidence, setEvidence] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cat = CATEGORY_META[quest.category]
  const short = evidence.trim().length < MIN

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (short || busy) return
    setBusy(true); setError('')
    try { await onSubmit(evidence.trim()) }
    catch (err) { setError(err instanceof Error ? err.message : 'Gagal mengklaim quest.'); setBusy(false) }
  }

  return (
    <Modal title={`Quest: ${quest.title}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <Kicker className="tracking-[1.4px]"><span style={{ color: cat.color }}>{cat.glyph} {cat.label}</span></Kicker>
          <h2 className="mt-1.5 font-pixel text-[26px] font-semibold leading-tight text-white sm:text-[30px]">{quest.title}</h2>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-body text-[13px] text-lq-body">
            <span>{DIFFICULTY_LABEL[quest.difficulty]}{quest.minutes ? ` · ± ${quest.minutes} menit` : ''}</span>
            <span><b className="font-bold text-pixel-gold">+{quest.xp} XP</b> · {quest.gold} gold</span>
          </p>
        </div>

        <section aria-label="Instruksi" className="border-2 border-pixel-border border-l-4 border-l-pixel-gold bg-lq-inner px-4 py-3">
          <p className="mb-1 font-body text-xs font-bold uppercase tracking-[1.4px] text-lq-label">Instruksi</p>
          <p className="whitespace-pre-wrap font-body text-sm leading-relaxed text-pixel-text">{quest.description}</p>
        </section>

        <GameTextarea
          label="Bukti: apa yang benar-benar kamu kerjakan?" rows={4} value={evidence} maxLength={600} maxCount={600}
          onChange={(e) => setEvidence(e.target.value)}
          hint={`Tulis minimal ${MIN} karakter dengan kata-katamu sendiri. Kerjakan dulu di dunia nyata, baru klaim hadiahnya.`}
          error={error || undefined}
        />

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <GameButton type="button" variant="ghost" onClick={onClose}>Batal</GameButton>
          <GameButton type="submit" variant="primary" disabled={short || busy}>{busy ? 'Mengklaim…' : 'Klaim Hadiah'}</GameButton>
        </div>
      </form>
    </Modal>
  )
}
