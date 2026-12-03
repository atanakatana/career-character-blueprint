import Link from 'next/link'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { buttonVariants } from '@/components/ui/PixelButton'
import { Icon, type IconName } from './icons'

/** What the Pro tier actually contains (mirrors the shipped screens; nothing here is a promise of future features). */
const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'today', title: 'Quest harian', text: 'Selesai dengan bukti tertulis; XP, gold, streak dan level dihitung server.' },
  { icon: 'boss', title: 'Boss mingguan', text: 'HP menyesuaikan ritme 14 harimu, selalu bisa dikalahkan.' },
  { icon: 'skills', title: 'Skill tree & toko', text: 'Enam cabang skill, perlengkapan, tempa, dan companion.' },
  { icon: 'journal', title: 'Jurnal & kalender', text: 'Refleksi harian dan agenda interview atau deadline.' },
  { icon: 'stats', title: 'Statistik', text: 'Progres dari catatanmu sendiri, tanpa angka rekaan.' },
  { icon: 'jobs', title: 'Pelacak lamaran', text: 'Pipeline dari dilamar sampai offer, dengan pengingat tindak lanjut.' },
]

/** Shown to non-Pro accounts. The real gate is the API (403 upgrade_required). */
export function UpgradeScreen() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
      <PixelPanel padding="lg" className="space-y-6">
        <div className="space-y-2 text-center sm:text-left">
          <p className="font-body font-semibold text-label text-pixel-gold uppercase tracking-widest">Fitur Pro</p>
          <h1 className="font-pixel text-2xl text-pixel-text">LifeQuest: Habit Tracker RPG</h1>
          <p className="font-body text-sm text-pixel-muted max-w-prose">
            Ubah langkah kecil karier harianmu jadi petualangan yang bisa kamu ukur. Tersedia di paket <b className="text-pixel-text">Career Blueprint + Habit Tracker</b>.
          </p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Yang kamu dapatkan">
          {FEATURES.map((f) => (
            <li key={f.title} className="pixel-panel-subtle p-3 flex gap-3">
              <span className="shrink-0 grid place-items-center w-10 h-10 border-2 border-pixel-gold-dark bg-[#141c2b] text-pixel-gold"><Icon name={f.icon} size={20} /></span>
              <div className="min-w-0">
                <p className="font-body font-semibold text-sm text-pixel-text">{f.title}</p>
                <p className="font-body text-xs text-pixel-muted">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/pricing" className={buttonVariants({ variant: 'primary', size: 'md' })}>Lihat Paket</Link>
          <Link href="/dashboard" className={buttonVariants({ variant: 'ghost', size: 'md' })}>Kembali ke Dashboard</Link>
        </div>
      </PixelPanel>
    </div>
  )
}
