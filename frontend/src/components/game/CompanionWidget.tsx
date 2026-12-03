'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import Link from 'next/link'

/** Companion whose mood is derived from real activity — and never guilt-trips. */
export function CompanionWidget() {
  const { setState } = useGame()
  const c = useAsync(() => gameApi.companion())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const reduced = usePrefersReducedMotion()
  const d = c.data

  const interact = async () => {
    setBusy(true); setErr('')
    try { c.setData(await gameApi.interact()); setState(await gameApi.state()) }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal.') }
    finally { setBusy(false) }
  }

  const equip = async (id: string) => {
    try { const r = await gameApi.equip(id); setState(r.state); await c.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal.') }
  }

  return (
    <PixelPanel padding="md" className="space-y-3">
      <h2 className="font-body font-semibold text-label-lg text-pixel-text">Companion</h2>
      {c.loading && !d && <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat…</p>}
      {d && !d.has_companion && (
        <p className="font-body text-sm text-pixel-muted">
          Kamu belum punya companion. <Link href="/dashboard/tracker/shop" className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch underline text-pixel-gold">Adopsi satu di Toko</Link> — ia bereaksi pada progresmu,
          tanpa pernah menghakimimu saat kamu beristirahat.
        </p>
      )}
      {d && d.has_companion && d.pet && d.mood && (
        <div className="grid grid-cols-[auto_1fr] gap-4 items-center">
          <div className={reduced ? '' : 'animate-pixel-float'} style={{ filter: d.mood.id === 'resting' ? 'saturate(.7)' : undefined }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={d.pet.icon ?? ''} alt={d.pet.name} width={96} height={96} style={{ imageRendering: 'pixelated', width: 96, height: 96, objectFit: 'contain' }} />
          </div>
          <div className="space-y-2">
            <p className="font-body font-semibold text-label" style={{ color: d.mood.color }}>{d.pet.name.toUpperCase()} · {d.mood.label.toUpperCase()}</p>
            <p className="font-body text-sm text-pixel-text" aria-live="polite">{d.line}</p>
            {d.reasons.length > 0 && <p className="font-body text-xs text-pixel-muted">Karena: {d.reasons.join(' · ')}</p>}
            <PixelButton size="sm" variant="secondary" disabled={busy || d.interacted_today} onClick={interact}>
              {d.interacted_today ? '♥ Sudah disapa hari ini' : `♥ Sapa (+${d.interact_gold} gold)`}
            </PixelButton>
          </div>
        </div>
      )}
      {d && d.owned.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ganti companion">
          {d.owned.filter((p) => !p.equipped).map((p) => (
            <PixelButton key={p.id} size="sm" variant="ghost" onClick={() => equip(p.id)}>Ganti ke {p.name}</PixelButton>
          ))}
        </div>
      )}
      {err && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{err}</p>}
    </PixelPanel>
  )
}
