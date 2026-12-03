'use client'

import { useState } from 'react'
import { Modal } from './Modal'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelTextarea } from '@/components/ui/PixelTextarea'
import { CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/game/ui'
import type { Quest } from '@/lib/game/types'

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
      <form onSubmit={submit} className="space-y-4">
        <div>
          <p className="font-body font-semibold text-label" style={{ color: cat.color }}>{cat.glyph} {cat.label.toUpperCase()}</p>
          <h2 className="font-pixel text-lg text-pixel-text mt-1">{quest.title}</h2>
          <p className="font-body font-semibold text-label text-pixel-muted mt-1">
            {DIFFICULTY_LABEL[quest.difficulty].toUpperCase()}{quest.minutes ? ` · ± ${quest.minutes} MENIT` : ''} · +{quest.xp} XP · ◆{quest.gold} gold
          </p>
        </div>

        <section aria-label="Instruksi" className="pixel-panel-subtle p-3">
          <p className="font-body font-semibold text-label text-pixel-muted mb-1">INSTRUKSI</p>
          <p className="font-body text-sm text-pixel-text whitespace-pre-wrap">{quest.description}</p>
        </section>

        <PixelTextarea
          label="Bukti: apa yang benar-benar kamu kerjakan?" rows={4} value={evidence} maxLength={600} maxCount={600}
          onChange={(e) => setEvidence(e.target.value)}
          hint={`Tulis minimal ${MIN} karakter dengan kata-katamu sendiri. Kerjakan dulu di dunia nyata, baru klaim hadiahnya.`}
          error={error || undefined}
        />

        <div className="flex gap-3 justify-end">
          <PixelButton type="button" variant="ghost" onClick={onClose}>Batal</PixelButton>
          <PixelButton type="submit" variant="primary" disabled={short || busy}>{busy ? 'Mengklaim…' : 'Klaim Hadiah'}</PixelButton>
        </div>
      </form>
    </Modal>
  )
}
