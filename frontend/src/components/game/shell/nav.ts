import type { GameIconName } from '../ui/GameIcon'

/**
 * Tracker navigation for the Mk42 shell. Labels, grouping and tab order follow Ata's sprint17 menu for
 * now (decisions K1/K4, still to be confirmed with Ata and Tantus); the Mk42 alternative is
 * Markas · Misi · Boss · Jurnal · Lainnya with Mk42's names. Changing that later is this one file.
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
      { href: T, label: 'Hari Ini', icon: 'quest', kicker: 'Utama', title: 'Hari Ini' },
      { href: `${T}/boss`, label: 'Boss', icon: 'boss', kicker: 'Utama', title: 'Boss' },
      { href: `${T}/journal`, label: 'Jurnal', icon: 'journal', kicker: 'Utama', title: 'Jurnal' },
      { href: `${T}/calendar`, label: 'Kalender', icon: 'calendar', kicker: 'Utama', title: 'Kalender' },
    ],
  },
  {
    label: 'Karier',
    items: [
      { href: `${T}/jobs`, label: 'Lamaran', icon: 'briefcase', kicker: 'Karier', title: 'Lamaran' },
      { href: `${T}/stats`, label: 'Statistik', icon: 'chart', kicker: 'Karier', title: 'Statistik' },
    ],
  },
  {
    label: 'Dunia',
    items: [
      { href: `${T}/camp`, label: 'Camp', icon: 'camp', kicker: 'Dunia', title: 'Camp' },
      { href: `${T}/character`, label: 'Karakter', icon: 'user', kicker: 'Dunia', title: 'Karakter' },
      { href: `${T}/skills`, label: 'Skill', icon: 'tree', kicker: 'Dunia', title: 'Skill' },
      { href: `${T}/shop`, label: 'Toko', icon: 'coin', kicker: 'Dunia', title: 'Toko' },
    ],
  },
  {
    label: 'Bantuan',
    items: [
      { href: `${T}/credits`, label: 'Kredit & lisensi', icon: 'star', kicker: 'Bantuan', title: 'Kredit & lisensi' },
    ],
  },
]

const ALL = NAV_GROUPS.flatMap((g) => g.items)

/** Phone tab bar: four main screens + "Lainnya", in Ata's order. */
export const TAB_ITEMS: NavItem[] = [T, `${T}/boss`, `${T}/character`, `${T}/journal`]
  .map((href) => ALL.find((i) => i.href === href)!)

export function navItemFor(path: string | null): NavItem {
  return ALL.find((i) => i.href === path) ?? ALL[0]
}
