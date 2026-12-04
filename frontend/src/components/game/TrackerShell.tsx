'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { fmt } from '@/lib/game/ui'
import { useGame } from './GameProvider'
import { Hud, LevelBadge } from './Hud'
import { CharacterSprite } from './CharacterSprite'
import { RewardModal } from './RewardModal'
import { ToastHost } from './ToastHost'
import { Icon, type IconName } from './icons'

interface NavItem { href: string; label: string; icon: IconName }

const ROOT = '/dashboard/tracker'

/** Grouped like the ReLuma "Ringkas" sidebar: daily loop first, career tools, then the world. */
const GROUPS: { label: string; items: NavItem[] }[] = [
  { label: 'Utama', items: [
    { href: ROOT, label: 'Hari Ini', icon: 'today' },
    { href: `${ROOT}/boss`, label: 'Boss', icon: 'boss' },
    { href: `${ROOT}/journal`, label: 'Jurnal', icon: 'journal' },
    { href: `${ROOT}/calendar`, label: 'Kalender', icon: 'calendar' },
  ] },
  { label: 'Karier', items: [
    { href: `${ROOT}/jobs`, label: 'Lamaran', icon: 'jobs' },
    { href: `${ROOT}/stats`, label: 'Statistik', icon: 'stats' },
  ] },
  { label: 'Dunia', items: [
    { href: `${ROOT}/camp`, label: 'Camp', icon: 'camp' },
    { href: `${ROOT}/character`, label: 'Karakter', icon: 'hero' },
    { href: `${ROOT}/skills`, label: 'Skill', icon: 'skills' },
    { href: `${ROOT}/shop`, label: 'Toko', icon: 'shop' },
  ] },
  { label: 'Bantuan', items: [
    { href: `${ROOT}/credits`, label: 'Kredit & lisensi', icon: 'credits' },
  ] },
]

/** Phone tab bar: the four daily screens + a sheet for everything else. */
const TAB_HREFS = [ROOT, `${ROOT}/boss`, `${ROOT}/character`, `${ROOT}/journal`]
const ALL_ITEMS = GROUPS.flatMap((g) => g.items)
const TABS = TAB_HREFS.map((h) => ALL_ITEMS.find((i) => i.href === h)!)
const MORE_ITEMS = ALL_ITEMS.filter((i) => !TAB_HREFS.includes(i.href))

export function TrackerShell({ children }: { children: React.ReactNode }) {
  const { state } = useGame()
  const path = usePathname()
  const [sheet, setSheet] = useState(false)
  const isOn = (href: string) => (href === ROOT ? path === ROOT : path === href || path.startsWith(`${href}/`))
  const moreOn = MORE_ITEMS.some((i) => isOn(i.href))
  const c = state.character
  const p = state.progress

  useEffect(() => { setSheet(false) }, [path])
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 pb-28 lg:pb-8 lg:grid lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-6 lg:items-start">
      {/* ── Sidebar (≥ lg) ─────────────────────────────── */}
      <aside className="hidden lg:flex flex-col gap-4 sticky top-[4.5rem]" aria-label="Navigasi LifeQuest">
        <Link href={`${ROOT}/character`} className="pixel-panel-subtle p-3 flex items-center gap-3 hover:border-pixel-gold motion-safe:transition-colors">
          <div className="shrink-0 bg-[#141c2b] border-2 border-pixel-border">
            <CharacterSprite look={{ gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }} size={56} label={`Karakter ${c.name ?? ''}`} />
          </div>
          <div className="min-w-0 leading-tight space-y-1">
            <p className="font-pixel text-base text-pixel-text truncate">{c.name}</p>
            <p className="font-body font-semibold text-label text-pixel-blue uppercase truncate">{p.rank.rank}</p>
            <p className="font-body font-semibold text-label text-pixel-gold">LV {p.level}</p>
          </div>
        </Link>
        <div className="flex items-center justify-between px-1 font-body font-semibold text-label text-pixel-muted">
          <span className="inline-flex items-center gap-1.5 text-pixel-gold"><Icon name="coin" size={14} />{fmt(p.gold)}</span>
          <span className="inline-flex items-center gap-1.5 text-pixel-green"><Icon name="spark" size={14} />{p.skill_points} SP</span>
        </div>

        <nav aria-label="Menu LifeQuest" className="space-y-4">
          {GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-2 pb-1 font-body font-semibold text-label uppercase tracking-widest text-pixel-muted">{g.label}</p>
              <ul className="space-y-1">
                {g.items.map((i) => {
                  const on = isOn(i.href)
                  return (
                    <li key={i.href}>
                      <Link href={i.href} aria-current={on ? 'page' : undefined}
                        className={cn('flex items-center gap-3 px-2.5 py-2.5 border-2 font-body text-sm motion-safe:transition-colors',
                          on ? 'border-pixel-gold bg-pixel-panel text-pixel-text shadow-pixel-sm' : 'border-transparent text-[#c9d4e3] hover:bg-pixel-panel hover:text-pixel-text')}>
                        <Icon name={i.icon} className={on ? 'text-pixel-gold' : 'text-pixel-muted'} />
                        {i.label}
                        {i.href === `${ROOT}/skills` && p.skill_points > 0 && (
                          <span className="ml-auto min-w-[1.25rem] h-5 px-1.5 inline-flex items-center justify-center bg-pixel-gold text-pixel-bg font-body font-semibold text-label" aria-label={`${p.skill_points} poin skill`}>{p.skill_points}</span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* ── Main column ────────────────────────────────── */}
      <div className="min-w-0 space-y-5">
        <Hud state={state} />
        <div id="tracker-main">{children}</div>
      </div>

      <RewardModal />
      <ToastHost />

      {/* ── Phone tab bar (< lg) ───────────────────────── */}
      <nav aria-label="Menu LifeQuest" className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t-2 border-pixel-border bg-[#0d1220f5] backdrop-blur-sm pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-5">
          {TABS.map((t) => {
            const on = isOn(t.href)
            return (
              <li key={t.href}>
                <Link href={t.href} aria-current={on ? 'page' : undefined}
                  className={cn('flex flex-col items-center justify-center gap-1 min-h-[3.5rem] border-t-[3px] font-body font-semibold text-label uppercase',
                    on ? 'border-pixel-gold text-pixel-gold' : 'border-transparent text-pixel-muted')}>
                  <Icon name={t.icon} size={20} />{t.label}
                </Link>
              </li>
            )
          })}
          <li>
            <button type="button" onClick={() => setSheet((v) => !v)} aria-expanded={sheet} aria-controls="tracker-more"
              className={cn('w-full flex flex-col items-center justify-center gap-1 min-h-[3.5rem] border-t-[3px] font-body font-semibold text-label uppercase',
                sheet || moreOn ? 'border-pixel-gold text-pixel-gold' : 'border-transparent text-pixel-muted')}>
              <Icon name="more" size={20} />Lainnya
            </button>
          </li>
        </ul>
      </nav>

      {sheet && (
        <div className="lg:hidden fixed inset-0 z-30" role="presentation">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-black/60" onClick={() => setSheet(false)} />
          <div id="tracker-more" role="dialog" aria-label="Menu lainnya"
            className="absolute inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] pixel-panel p-4 motion-safe:animate-pixel-slide-in">
            <div className="flex items-center justify-between mb-3">
              <p className="font-body font-semibold text-label-lg text-pixel-gold">LAINNYA</p>
              <LevelBadge level={p.level} />
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {MORE_ITEMS.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} aria-current={isOn(i.href) ? 'page' : undefined}
                    className={cn('flex items-center gap-3 min-h-[3rem] px-3 border-2 font-body text-sm',
                      isOn(i.href) ? 'border-pixel-gold text-pixel-text bg-pixel-panel' : 'border-pixel-border bg-[#141c2b] text-[#e5ecf6]')}>
                    <Icon name={i.icon} className="text-pixel-gold" />{i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
