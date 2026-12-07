'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { logout } from '@/lib/auth'
import { cn } from '@/lib/utils'

const TRACKER = '/dashboard/tracker'

/**
 * Single top bar for the signed-in area (`/dashboard/**`).
 *
 * Replaces the three stacked strips the logged-in user used to see (marketing navbar, the
 * "Dashboard / Log out" strip and, inside the tracker, the HUD) with one 48px/56px bar.
 * Every destination the old chrome offered is still reachable: Dashboard, LifeQuest tracker,
 * a new Blueprint (`/create`) and Log out. On phones the tracker has its own bottom tab bar,
 * so the bar keeps to brand + the two essentials.
 */
export function AppTopBar() {
  const path = usePathname() ?? ''
  const inTracker = path === TRACKER || path.startsWith(`${TRACKER}/`)

  const link = (active: boolean) => cn(
    'inline-flex items-center whitespace-nowrap px-2.5 sm:px-3 min-h-touch-sm max-lg:min-h-touch border-2 font-pixel text-label-lg uppercase motion-safe:transition-colors',
    active ? 'border-pixel-gold text-pixel-gold bg-pixel-panel' : 'border-transparent text-pixel-muted hover:text-pixel-text hover:border-pixel-border',
  )

  return (
    <header className="sticky top-0 z-nav border-b-2 border-pixel-border bg-pixel-bg/95 backdrop-blur-sm">
      <a href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-2 focus:z-toast focus:px-3 focus:py-2 focus:bg-pixel-gold focus:text-pixel-bg font-pixel text-label-lg">
        Skip to content
      </a>
      {/* In the tracker the bar spans the screen so the logo lines up with the full-height LifeQuest sidebar. */}
      <div className={cn('max-w-6xl mx-auto px-4 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-3', inTracker && 'max-w-none px-3.5 sm:px-3.5')}>
        <Link href={inTracker ? TRACKER : '/dashboard'} className="flex items-center gap-2.5 min-w-0 min-h-touch-sm max-lg:min-h-touch group" aria-label={inTracker ? 'LifeQuest — Today' : 'Dashboard'}>
          {inTracker ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/brand/lifequest-logo.webp" alt="" width={32} height={32} className="shrink-0 w-8 h-8" style={{ imageRendering: 'pixelated' }} />
          ) : (
            <span className="shrink-0 w-8 h-8 bg-pixel-gold flex items-center justify-center shadow-pixel-gold-sm motion-safe:transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5">
              <span className="font-pixel text-label text-pixel-bg leading-none font-bold">CC</span>
            </span>
          )}
          <span className="font-pixel text-base sm:text-lg text-pixel-gold truncate">
            {inTracker ? 'LifeQuest' : <><span className="max-sm:hidden">Career </span>Blueprint</>}
          </span>
        </Link>

        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          <Link href="/dashboard" aria-current={path === '/dashboard' ? 'page' : undefined} className={link(path === '/dashboard')}>Dashboard</Link>
          <Link href={TRACKER} aria-current={inTracker ? 'page' : undefined} className={cn(link(inTracker), 'max-sm:hidden')}>LifeQuest</Link>
          <Link href="/create" className={cn(link(false), 'max-sm:hidden')}>New Blueprint</Link>
          <button type="button" onClick={logout} className={cn(link(false), 'cursor-pointer')}>Log out</button>
        </nav>
      </div>
    </header>
  )
}
