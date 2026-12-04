'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { buttonVariants } from '@/components/ui/PixelButton'
import { useEntry } from '@/lib/entry'

export function PixelNavbar() {
  const entry = useEntry()
  // The sign-in and sign-up pages already are the way in; repeating it in the header just adds choices.
  const path = usePathname()
  const onAuthPage = path === '/login' || path === '/register'
  return (
    <header className="w-full border-b-2 border-pixel-border bg-pixel-panel/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 min-h-touch-sm max-lg:min-h-touch min-w-touch-sm max-lg:min-w-touch group">
          <div
            className="w-8 h-8 bg-pixel-gold flex items-center justify-center flex-shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5"
            style={{ boxShadow: '2px 2px 0px #C4A033' }}
          >
            <span className="font-body font-semibold text-label text-pixel-bg leading-none">CC</span>
          </div>
          <span className="font-pixel text-base text-pixel-gold hidden sm:block">
            Character Career Blueprint
          </span>
          <span className="font-pixel text-base text-pixel-gold sm:hidden max-[400px]:hidden">
            CCBlueprint
          </span>
        </Link>

        {/* One way in: signed-out visitors get "Log in" + one start button, signed-in users get their dashboard. */}
        {!onAuthPage && (
          <nav aria-label="Account" className="flex items-center gap-2 sm:gap-3 min-h-[2.75rem]">
            {entry.loggedIn === true && (
              <Link href="/dashboard" className={buttonVariants({ variant: 'primary', size: 'sm' })}>Dashboard</Link>
            )}
            {entry.loggedIn === false && (
              <>
                <Link href="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Log in</Link>
                <Link href={entry.href} className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                  {entry.label === 'Start free' ? 'Start free' : 'Start'}
                </Link>
              </>
            )}
          </nav>
        )}

      </div>
    </header>
  )
}
