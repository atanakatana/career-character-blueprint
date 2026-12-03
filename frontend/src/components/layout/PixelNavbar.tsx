import Link from 'next/link'
import { PixelButton } from '@/components/ui/PixelButton'

export function PixelNavbar() {
  return (
    <header className="w-full border-b-2 border-pixel-border bg-pixel-panel/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 min-h-touch-sm max-lg:min-h-touch group">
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

        {/* Nav links + CTA */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard/tracker">
            <PixelButton variant="ghost" size="sm" className="max-sm:px-3" aria-label="Habit Tracker">
              🎮 <span className="max-sm:sr-only">Habit&nbsp;Tracker</span>
            </PixelButton>
          </Link>
          <Link href="/create">
            <PixelButton variant="primary" size="sm" className="max-sm:px-3">
              ▶ Start<span className="max-sm:hidden">&nbsp;Quest</span>
            </PixelButton>
          </Link>
        </div>

      </div>
    </header>
  )
}
