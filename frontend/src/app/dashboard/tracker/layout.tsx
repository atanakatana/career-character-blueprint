'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { GameProvider, useGame } from '@/components/game/GameProvider'
import { Hud } from '@/components/game/Hud'
import { Onboarding } from '@/components/game/Onboarding'
import { RewardModal } from '@/components/game/RewardModal'
import { UpgradeScreen } from '@/components/game/UpgradeScreen'
import { PixelButton } from '@/components/ui/PixelButton'
import { gameApi, UpgradeRequiredError } from '@/lib/game/api'
import { cn } from '@/lib/utils'
import type { GameContent, GameState } from '@/lib/game/types'

const TABS = [
  { href: '/dashboard/tracker', label: 'Quest' },
  { href: '/dashboard/tracker/boss', label: 'Boss' },
  { href: '/dashboard/tracker/character', label: 'Karakter' },
  { href: '/dashboard/tracker/skills', label: 'Skill' },
  { href: '/dashboard/tracker/shop', label: 'Toko' },
  { href: '/dashboard/tracker/journal', label: 'Jurnal' },
  { href: '/dashboard/tracker/calendar', label: 'Kalender' },
  { href: '/dashboard/tracker/stats', label: 'Statistik' },
  { href: '/dashboard/tracker/jobs', label: 'Lamaran' },
]

function Shell({ children }: { children: React.ReactNode }) {
  const { state } = useGame()
  const path = usePathname()
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <Hud state={state} />
      <nav aria-label="Menu LifeQuest" className="-mx-4 sm:mx-0 overflow-x-auto">
        <ul className="flex gap-1 px-4 sm:px-0 min-w-max">
          {TABS.map((t) => {
            const on = path === t.href
            return (
              <li key={t.href}>
                <Link href={t.href} aria-current={on ? 'page' : undefined}
                  className={cn('block px-3 py-2.5 border-2 font-press text-[0.42rem] uppercase tracking-wider whitespace-nowrap',
                    on ? 'border-pixel-gold text-pixel-gold bg-pixel-panel' : 'border-pixel-border text-pixel-muted hover:text-pixel-text')}>
                  {t.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <div id="tracker-main">{children}</div>
      <p className="text-center font-body text-xs text-pixel-muted">
        <Link href="/dashboard/tracker/credits" className="underline">Kredit &amp; lisensi aset</Link>
      </p>
      <RewardModal />
    </div>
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
