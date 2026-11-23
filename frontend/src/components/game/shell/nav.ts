import type { GameIconName } from '../ui/GameIcon'

/**
 * Tracker navigation, laid out like the Mk42 "Ringkas" sidebar (reluma-mk40.js R40_NAV) but
 * listing only the routes that exist in app/dashboard/tracker. Mk42 screens without a backend
 * here (camp, NPCs, Pindai CV, Keuangan, Prestige, …) are intentionally absent.
 */
export interface NavItem {
  href: string
  label: string
  icon: GameIconName
  /** Top bar: small gold label + page title. */
  kicker: string
  title: string
}

export interface NavGroup { label: string; items: NavItem[] }

const T = '/dashboard/tracker'

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [
      { href: T, label: 'Misi', icon: 'quest', kicker: 'Misi', title: 'Papan Misi Harian' },
      { href: `${T}/boss`, label: 'Boss', icon: 'boss', kicker: 'Boss', title: 'Gerbang Tantangan' },
      { href: `${T}/journal`, label: 'Jurnal', icon: 'journal', kicker: 'Jurnal', title: 'Diary Harian' },
      { href: `${T}/calendar`, label: 'Kalender', icon: 'calendar', kicker: 'Jurnal', title: 'Kalender' },
    ],
  },
  {
    label: 'Karier',
    items: [
      { href: `${T}/jobs`, label: 'Tracker Lamaran', icon: 'briefcase', kicker: 'Karier', title: 'Tracker Lamaran' },
      { href: `${T}/stats`, label: 'Rekap Perkembangan', icon: 'chart', kicker: 'Karier', title: 'Rekap Perkembangan' },
    ],
  },
  {
    label: 'Dunia',
    items: [
      { href: `${T}/character`, label: 'Karakter', icon: 'user', kicker: 'Dunia', title: 'Karakter' },
      { href: `${T}/shop`, label: 'Toko', icon: 'coin', kicker: 'Dunia', title: 'Toko' },
      { href: `${T}/skills`, label: 'Skill Tree', icon: 'tree', kicker: 'Dunia', title: 'Skill Tree' },
    ],
  },
  {
    label: 'Bantuan',
    items: [
      { href: `${T}/credits`, label: 'Kredit Aset', icon: 'star', kicker: 'Bantuan', title: 'Kredit Aset' },
    ],
  },
]

const ALL = NAV_GROUPS.flatMap((g) => g.items)

/** Phone tab bar: four main screens + "Lainnya" (reluma-mk40.js r40Tabs). */
export const TAB_ITEMS: NavItem[] = [T, `${T}/boss`, `${T}/journal`, `${T}/character`]
  .map((href) => ALL.find((i) => i.href === href)!)

export function navItemFor(path: string | null): NavItem {
  return ALL.find((i) => i.href === path) ?? ALL[0]
}
