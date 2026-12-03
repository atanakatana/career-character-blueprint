import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Brand } from './shell/TrackerShell'
import { GameIcon, GamePanel, Kicker, gameButtonVariants, type GameIconName } from './ui'

/*
 * Shown to non-Pro accounts. The real gate is the API (403 upgrade_required). Mk42 has no paywall, so this
 * reuses its pieces (lantern brand, gold panel, line icons, gold button). Same copy and the same /pricing link
 * as before; the feature list is the old sentence split into items.
 */
const FEATURES: [GameIconName, string][] = [
  ['quest', 'Quest harian dengan bukti'],
  ['star', 'XP & level'],
  ['boss', 'Boss mingguan'],
  ['tree', 'Skill tree'],
  ['coin', 'Toko & companion'],
  ['journal', 'Jurnal & kalender'],
  ['chart', 'Statistik'],
  ['briefcase', 'Pelacak lamaran kerja'],
]

export function UpgradeScreen() {
  return (
    <div className="lq-app">
      <div className="mx-auto max-w-[560px] px-4 pb-16 pt-8 sm:pt-12">
        <Brand />
        <GamePanel variant="highlight" padding="lg" className="mt-6 space-y-5">
          <div>
            <Kicker>
              <span className="inline-flex items-center gap-1.5"><GameIcon name="lock" size={14} />Fitur Pro</span>
            </Kicker>
            <h1 className="my-2 font-pixel text-[28px] font-semibold leading-tight text-white sm:text-[34px]">LifeQuest: Habit Tracker RPG</h1>
            <p className="font-body text-[15px] leading-relaxed text-lq-body">
              Tersedia di paket <b className="text-white">Career Blueprint + Habit Tracker</b>.
            </p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2" aria-label="Isi LifeQuest">
            {FEATURES.map(([icon, label]) => (
              <li key={label} className="flex items-center gap-2.5 border-2 border-pixel-border bg-lq-inner px-3 py-2.5 font-body text-sm font-semibold text-white">
                <GameIcon name={icon} className="text-pixel-gold" />{label}
              </li>
            ))}
          </ul>
          <Link href="/pricing" className={cn(gameButtonVariants({ variant: 'primary', size: 'md' }), 'w-full no-underline')}>
            Lihat Paket
          </Link>
        </GamePanel>
      </div>
    </div>
  )
}
