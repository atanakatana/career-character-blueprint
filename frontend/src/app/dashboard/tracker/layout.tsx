'use client'

import { useEffect, useState } from 'react'
import { GameProvider } from '@/components/game/GameProvider'
import { Onboarding } from '@/components/game/Onboarding'
import { TrackerShell } from '@/components/game/shell/TrackerShell'
import { UpgradeScreen } from '@/components/game/UpgradeScreen'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelLoader } from '@/components/ui/PixelLoader'
import { gameApi, UpgradeRequiredError } from '@/lib/game/api'
import type { GameContent, GameState } from '@/lib/game/types'

type Phase = { kind: 'loading' } | { kind: 'upgrade' } | { kind: 'error'; message: string } | { kind: 'onboard' } | { kind: 'ready' }

/** The tracker UI is Indonesian while the document is declared `en`: mark it so screen readers pick the right voice. */
export default function TrackerLayout({ children }: { children: React.ReactNode }) {
  return <div lang="id"><TrackerGate>{children}</TrackerGate></div>
}

function TrackerGate({ children }: { children: React.ReactNode }) {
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
    return <div className="max-w-3xl mx-auto px-4 py-16 flex justify-center"><PixelLoader label="Memuat LifeQuest…" /></div>
  }
  if (phase.kind === 'upgrade') return <UpgradeScreen />
  if (phase.kind === 'error' || !state || !content) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
        <p role="alert" className="font-body font-semibold text-label text-pixel-error">{phase.kind === 'error' ? phase.message : 'Gagal memuat.'}</p>
        <PixelButton variant="secondary" onClick={() => window.location.reload()}>Coba Lagi</PixelButton>
      </div>
    )
  }
  if (phase.kind === 'onboard') {
    return <Onboarding state={state} content={content} onDone={(s) => { setState(s); setPhase({ kind: 'ready' }) }} />
  }
  return (
    <GameProvider initial={state} content={content}>
      <TrackerShell>{children}</TrackerShell>
    </GameProvider>
  )
}
