'use client'

import { useEffect, useState } from 'react'
import { GameProvider } from '@/components/game/GameProvider'
import { Onboarding } from '@/components/game/Onboarding'
import { RewardModal } from '@/components/game/RewardModal'
import { UpgradeScreen } from '@/components/game/UpgradeScreen'
import { TrackerShell } from '@/components/game/shell/TrackerShell'
import { PixelButton } from '@/components/ui/PixelButton'
import { gameApi, UpgradeRequiredError } from '@/lib/game/api'
import type { GameContent, GameState } from '@/lib/game/types'

/** Mk42 "Ringkas" shell (sidebar / top bar / phone tab bar). Credits moved into the nav (Bantuan). */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TrackerShell>{children}</TrackerShell>
      <RewardModal />
    </>
  )
}

type Phase = { kind: 'loading' } | { kind: 'upgrade' } | { kind: 'error'; message: string } | { kind: 'onboard' } | { kind: 'ready' }

export default function TrackerLayout({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [state, setState] = useState<GameState | null>(null)
  const [content, setContent] = useState<GameContent | null>(null)

  useEffect(() => {
    Promise.all([gameApi.state(), gameApi.content()])
      .then(([s, c]) => { setState(s); setContent(c); setPhase({ kind: s.onboarded ? 'ready' : 'onboard' }) })
      .catch((err) => {
        if (err instanceof UpgradeRequiredError) setPhase({ kind: 'upgrade' })
        else setPhase({ kind: 'error', message: err instanceof Error ? err.message : 'Gagal memuat LifeQuest.' })
      })
  }, [])

  if (phase.kind === 'loading') {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center font-press text-xs text-pixel-muted" role="status">Memuat…</div>
  }
  if (phase.kind === 'upgrade') return <UpgradeScreen />
  if (phase.kind === 'error' || !state || !content) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
        <p role="alert" className="font-press text-[0.45rem] text-pixel-error">{phase.kind === 'error' ? phase.message : 'Gagal memuat.'}</p>
        <PixelButton variant="secondary" onClick={() => window.location.reload()}>Coba Lagi</PixelButton>
      </div>
    )
  }
  if (phase.kind === 'onboard') {
    return <Onboarding state={state} content={content} onDone={(s) => { setState(s); setPhase({ kind: 'ready' }) }} />
  }
  return (
    <GameProvider initial={state} content={content}>
      <Shell>{children}</Shell>
    </GameProvider>
  )
}
