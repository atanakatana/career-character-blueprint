import Link from 'next/link'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'

/** Shown to non-Pro accounts. The real gate is the API (403 upgrade_required). */
export function UpgradeScreen() {
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <PixelPanel padding="lg" className="text-center space-y-4">
        <p className="font-body font-semibold text-label text-pixel-gold uppercase tracking-widest">Fitur Pro</p>
        <h1 className="font-pixel text-lg text-pixel-text">LifeQuest: Habit Tracker RPG</h1>
        <p className="font-body text-sm text-pixel-muted">
          Quest harian dengan bukti, XP &amp; level, boss mingguan, skill tree, toko, companion, jurnal, kalender,
          statistik, dan pelacak lamaran kerja — tersedia di paket <b>Career Blueprint + Habit Tracker</b>.
        </p>
        <Link href="/pricing"><PixelButton variant="primary" className="w-full">Lihat Paket</PixelButton></Link>
      </PixelPanel>
    </div>
  )
}
