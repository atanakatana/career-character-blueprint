import Link from 'next/link'
import { cn } from '@/lib/utils'
import { GameIcon, GamePanel, Kicker, gameButtonVariants, type GameIconName } from './ui'

/** What the Pro tier actually contains (mirrors the shipped screens; nothing here is a promise of future features). */
const FEATURES: { icon: GameIconName; title: string; text: string }[] = [
  { icon: 'quest', title: 'Quest harian', text: 'Selesai dengan bukti tertulis; XP, gold, streak dan level dihitung server.' },
  { icon: 'boss', title: 'Boss mingguan', text: 'HP menyesuaikan ritme 14 harimu, selalu bisa dikalahkan.' },
  { icon: 'tree', title: 'Skill tree & toko', text: 'Enam cabang skill, perlengkapan, tempa, dan companion.' },
  { icon: 'journal', title: 'Jurnal & kalender', text: 'Refleksi harian dan agenda interview atau deadline.' },
  { icon: 'chart', title: 'Statistik', text: 'Progres dari catatanmu sendiri, tanpa angka rekaan.' },
  { icon: 'briefcase', title: 'Pelacak lamaran', text: 'Pipeline dari dilamar sampai offer, dengan pengingat tindak lanjut.' },
]

/*
 * Shown to non-Pro accounts. The real gate is the API (403 upgrade_required).
 * reskin-v2 mix: Ata's sprint17 content (intro line, six features with what each one does, the way back to
 * the dashboard) in Mk42 pieces (gold panel, kicker with a lock, line icons, Mk42 buttons). Mk42 has no
 * paywall to copy. No Brand: Ata's AppTopBar above already carries the logo.
 */
export function UpgradeScreen() {
  return (
    <div className="lq-app">
      <div className="mx-auto max-w-[760px] px-4 pb-16 pt-8 sm:pt-12">
        <GamePanel variant="highlight" padding="lg" className="space-y-6">
          <div>
            <Kicker>
              <span className="inline-flex items-center gap-1.5"><GameIcon name="lock" size={14} />Fitur Pro</span>
            </Kicker>
            <h1 className="my-2 font-pixel text-[28px] font-semibold leading-tight text-white sm:text-[34px]">LifeQuest: Habit Tracker RPG</h1>
            <p className="max-w-[62ch] font-body text-[15px] leading-relaxed text-lq-body">
              Ubah langkah kecil karier harianmu jadi petualangan yang bisa kamu ukur. Tersedia di paket <b className="text-white">Career Blueprint + Habit Tracker</b>.
            </p>
          </div>

          <ul className="grid gap-2.5 sm:grid-cols-2" aria-label="Yang kamu dapatkan">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-3 border-2 border-pixel-border bg-lq-inner p-3">
                <span className="grid h-10 w-10 flex-none place-items-center border-2 border-pixel-gold-dark bg-pixel-panel text-pixel-gold">
                  <GameIcon name={f.icon} size={20} />
                </span>
                <div className="min-w-0">
                  <p className="font-body text-sm font-bold text-white">{f.title}</p>
                  <p className="mt-0.5 font-body text-[13px] leading-relaxed text-lq-body">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-[#3D506B] pt-5">
            <Link href="/pricing" className={cn(gameButtonVariants({ variant: 'primary', size: 'md' }), 'no-underline max-sm:w-full')}>Lihat Paket</Link>
            <Link href="/dashboard" className={cn(gameButtonVariants({ variant: 'ghost', size: 'md' }), 'no-underline max-sm:w-full')}>Kembali ke Dashboard</Link>
          </div>
        </GamePanel>
      </div>
    </div>
  )
}
