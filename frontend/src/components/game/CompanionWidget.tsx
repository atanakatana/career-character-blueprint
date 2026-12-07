'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { cn } from '@/lib/utils'
import { GameButton, GamePanel, SectionTitle } from './ui'

/** 7×6 pixel heart, drawn here (neither Mk42 nor the repo has emote art). */
function PixelHeart({ className }: { className?: string }) {
  const rows = ['.XX.XX.', 'XHXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']
  return (
    <svg viewBox="0 0 7 6" width={28} height={24} shapeRendering="crispEdges" aria-hidden="true" className={className}
      style={{ filter: 'drop-shadow(1px 1px 0 #3b0d1a)' }}>
      {rows.flatMap((r, y) => r.split('').map((ch, x) => ch === '.' ? null
        : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={ch === 'H' ? '#FFD1DC' : '#FF5C8A'} />))}
    </svg>
  )
}

/** Companion whose mood is derived from real activity — and never guilt-trips. */
export function CompanionWidget() {
  const { setState, toast } = useGame()
  const c = useAsync(() => gameApi.companion())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const reduced = usePrefersReducedMotion()
  const d = c.data
  // "Sapa" feedback (reskin-v2 addition, Alex's idea): the pet hops and a heart pops at its top-right corner.
  const [cheer, setCheer] = useState<number | null>(null)
  useEffect(() => {
    if (!cheer) return
    const t = window.setTimeout(() => setCheer(null), 1500)
    return () => window.clearTimeout(t)
  }, [cheer])

  const interact = async () => {
    setBusy(true); setErr('')
    try {
      const r = await gameApi.interact()
      c.setData(r); setCheer(Date.now())
      const gold = r.gold_gained ?? 0
      toast(`${r.pet?.name ?? 'Companion'} senang disapa${gold > 0 ? ` · +${gold} gold` : ''}`)
      setState(await gameApi.state())
    }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal.') }
    finally { setBusy(false) }
  }

  const equip = async (id: string) => {
    try { const r = await gameApi.equip(id); setState(r.state); await c.reload() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal.') }
  }

  return (
    <GamePanel as="section" padding="lg" aria-labelledby="ch-pet-title" className="space-y-4">
      <SectionTitle id="ch-pet-title">✧ Companion</SectionTitle>
      {c.loading && !d && <p role="status" className="font-body text-sm text-lq-label">Memuat…</p>}
      {d && !d.has_companion && (
        <div className="border-2 border-dashed border-[#3D506B] bg-[#142030] px-4 py-5">
          <strong className="block font-pixel text-xl text-pixel-gold">Belum punya companion</strong>
          <p className="mt-1 font-body text-sm leading-relaxed text-[#BCC9DC]">
            <Link href="/dashboard/tracker/shop" className="font-semibold text-pixel-gold underline underline-offset-2">Adopsi satu di Toko</Link>. Ia bereaksi pada progresmu,
            tanpa pernah menghakimimu saat kamu beristirahat.
          </p>
        </div>
      )}
      {d && d.has_companion && d.pet && d.mood && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          <div className="relative border-2 border-pixel-border bg-lq-inner p-2">
            {/* Hop on its own wrapper: the idle float below also uses transform. */}
            <div key={cheer ?? 'idle'} className={cn(cheer && !reduced && 'animate-lq-hop')}>
              <div className={cn(!reduced && 'animate-pixel-float')} style={{ filter: d.mood.id === 'resting' ? 'saturate(.7)' : undefined }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.pet.icon ?? ''} alt={d.pet.name} width={96} height={96} style={{ imageRendering: 'pixelated', width: 96, height: 96, objectFit: 'contain' }} />
              </div>
            </div>
            {cheer && <PixelHeart key={cheer} className={cn('absolute -right-3 -top-3', !reduced && 'animate-lq-heart')} />}
          </div>
          <div className="min-w-0 space-y-2">
            <p className="font-body text-sm font-bold">
              <span className="text-white">{d.pet.name}</span>
              <span className="ml-2 border px-1.5 py-0.5 text-xs uppercase tracking-wide" style={{ color: d.mood.color, borderColor: d.mood.color }}>{d.mood.label}</span>
            </p>
            <p className="font-body text-[15px] leading-relaxed text-lq-meta" aria-live="polite">{d.line}</p>
            {d.reasons.length > 0 && <p className="font-body text-xs leading-relaxed text-lq-label">Karena: {d.reasons.join(' · ')}</p>}
            <GameButton size="sm" variant="alt" disabled={busy || d.interacted_today} onClick={interact}>
              {d.interacted_today ? '♥ Sudah disapa hari ini' : `♥ Sapa (+${d.interact_gold} gold)`}
            </GameButton>
          </div>
        </div>
      )}
      {d && d.owned.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ganti companion">
          {d.owned.filter((p) => !p.equipped).map((p) => (
            <GameButton key={p.id} size="sm" variant="ghost" onClick={() => equip(p.id)}>Ganti ke {p.name}</GameButton>
          ))}
        </div>
      )}
      {err && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{err}</p>}
    </GamePanel>
  )
}
