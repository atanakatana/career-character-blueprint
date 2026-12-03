'use client'

import { useEffect, useState } from 'react'
import { GameProvider } from '@/components/game/GameProvider'
import { Onboarding } from '@/components/game/Onboarding'
import { RewardModal } from '@/components/game/RewardModal'
import { UpgradeScreen } from '@/components/game/UpgradeScreen'
import { TrackerShell } from '@/components/game/shell/TrackerShell'
import { GameButton, GamePanel } from '@/components/game/ui'
import { gameApi, UpgradeRequiredError } from '@/lib/game/api'
import type { GameContent, GameState } from '@/lib/game/types'

const LOGO = '/game/mk42/brand/lifequest-lantern-icon.webp'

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
    return (
      <div className="lq-app">
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 py-16" role="status">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="" width={56} height={56} className="motion-safe:animate-pulse" />
          <p className="font-body text-sm font-semibold text-lq-meta">Memuat LifeQuest…</p>
        </div>
      </div>
    )
  }
  if (phase.kind === 'upgrade') return <UpgradeScreen />
  if (phase.kind === 'error' || !state || !content) {
    return (
      <div className="lq-app">
        <div className="mx-auto max-w-[480px] px-4 py-16">
          <GamePanel padding="lg" className="space-y-4 border-l-4 border-l-pixel-error">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO} alt="" width={36} height={36} className="flex-none opacity-80" />
              <h1 className="font-pixel text-[24px] font-semibold leading-tight text-white">LifeQuest gagal dimuat</h1>
            </div>
            <p role="alert" className="font-body text-[15px] leading-relaxed text-[#FF8B8B]">{phase.kind === 'error' ? phase.message : 'Gagal memuat.'}</p>
            <GameButton variant="alt" onClick={() => window.location.reload()}>Coba Lagi</GameButton>
          </GamePanel>
        </div>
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
