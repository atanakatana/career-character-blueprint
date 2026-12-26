'use client'

import { useEffect, useState } from 'react'
import { GameProvider } from '@/components/game/GameProvider'
import { Onboarding } from '@/components/game/Onboarding'
import { CampfireBackdrop } from '@/components/game/shell/CampfireBackdrop'
import { TrackerShell } from '@/components/game/shell/TrackerShell'
import { UpgradeScreen } from '@/components/game/UpgradeScreen'
import Link from 'next/link'
import { GameButton, GamePanel, gameButtonVariants } from '@/components/game/ui'
import { cn } from '@/lib/utils'
import { gameApi, UpgradeRequiredError } from '@/lib/game/api'
import type { GameContent, GameState } from '@/lib/game/types'

const LOGO = '/game/mk42/brand/lifequest-lantern-icon.webp'

type Phase = { kind: 'loading' } | { kind: 'upgrade' } | { kind: 'error'; message: string } | { kind: 'onboard' } | { kind: 'ready' }

/** The tracker UI is Indonesian while the document is declared `en`: mark it so screen readers pick the right voice. */
export default function TrackerLayout({ children }: { children: React.ReactNode }) {
  // isolate: the backdrop has a negative z-index and must stay above the dashboard wrapper's own background.
  return <div lang="id" className="isolate"><CampfireBackdrop /><TrackerGate>{children}</TrackerGate></div>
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

  // reskin-v2: Mk42 look for the loading and error states (lantern logo pulsing as the loader, still under
  // reduced motion; red-edged panel with no second logo, Ata's AppTopBar has it). Phases, messages and the
  // reload are Ata's; "Kembali ke Dashboard" matches his Upgrade screen.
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
            <h1 className="font-pixel text-[24px] font-semibold leading-tight text-white">LifeQuest gagal dimuat</h1>
            <p role="alert" className="font-body text-[15px] leading-relaxed text-[#FF8B8B]">{phase.kind === 'error' ? phase.message : 'Gagal memuat.'}</p>
            <div className="flex flex-wrap gap-3">
              <GameButton variant="alt" onClick={() => window.location.reload()}>Coba Lagi</GameButton>
              <Link href="/dashboard" className={cn(gameButtonVariants({ variant: 'ghost', size: 'md' }), 'no-underline')}>Kembali ke Dashboard</Link>
            </div>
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
      <TrackerShell>{children}</TrackerShell>
    </GameProvider>
  )
}
