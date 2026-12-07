'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { fmt } from '@/lib/game/ui'
import type { GameState } from '@/lib/game/types'
import { CharacterSprite } from '../CharacterSprite'
import { Modal } from '../Modal'
import { useGame } from '../GameProvider'
import { RewardModal } from '../RewardModal'
import { ToastHost } from '../ToastHost'
import { WithCompanion } from '../WithCompanion'
import { GameIcon, GameMeter, Kicker } from '../ui'
import { NAV_GROUPS, TAB_ITEMS, navItemFor, type NavItem } from './nav'

/*
 * LifeQuest shell in the Mk42 "Ringkas" layout (_design-ref reluma-mk40.js r40Side/r40Top/r40Tabs,
 * reluma-mk40.css, reluma-mk42.css). Presentation only: every number shown comes from the server
 * GameState held by GameProvider. Mk42 parts with no backend here (Energi meter, Pecahan, music/SFX
 * buttons, locked-route badges) are left out on purpose.
 *
 * reskin-v2: sits under Ata's AppTopBar, which already carries the LifeQuest logo, so the sidebar and the
 * phone top bar show no Brand of their own (Brand stays exported for Onboarding / Upgrade). The reward
 * popup (with Ata's LEVEL UP banner) and the toasts are Ata's, rendered here as his shell did.
 */

const LOGO = '/game/mk42/brand/lifequest-lantern-icon.webp'

const STREAK_COPY: Record<GameState['streak']['status'], string> = {
  new: 'Mulai streak-mu hari ini',
  active: 'Streak aman hari ini',
  pending: 'Selesaikan satu quest untuk lanjut',
  protected: 'Tameng/istirahat siap melindungi',
  resting: 'Mulai lagi kapan saja — rekor tetap tersimpan',
}

/** Skill points waiting to be spent: the one count the player can act on right now. */
function badgeFor(item: NavItem, state: GameState): number {
  return item.href.endsWith('/skills') ? state.progress.skill_points : 0
}

function Badge({ n, label }: { n: number; label: string }) {
  if (n <= 0) return null
  return (
    <span aria-label={label}
      className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-pixel-gold px-1.5 font-body text-xs font-bold leading-none text-pixel-bg">
      {n}
    </span>
  )
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO} alt="" width={compact ? 32 : 34} height={compact ? 32 : 34} className="flex-none" />
      {!compact && (
        <div className="flex min-w-0 flex-col leading-tight">
          <strong className="font-pixel text-[23px] font-semibold text-pixel-text">LifeQuest</strong>
          <small className="font-body text-xs tracking-[2px] text-pixel-gold">OLEH RELUMA</small>
        </div>
      )}
    </div>
  )
}

function Sidebar({ state, path }: { state: GameState; path: string | null }) {
  const p = state.progress
  const c = state.character
  const name = c.name ?? 'Petualang'
  return (
    <aside aria-label="Menu LifeQuest"
      className="sticky top-14 hidden h-[calc(100vh-3.5rem)] flex-col gap-3 self-start overflow-y-auto border-r-2 border-pixel-border bg-lq-side/95 px-3.5 pb-7 pt-[18px] lg:flex">
      <Link href="/dashboard/tracker/character" aria-label={`Buka karakter ${name}`}
        className="flex w-full items-center gap-2.5 border-2 border-pixel-border bg-pixel-panel px-2.5 py-2 text-left shadow-lq-sm hover:border-lq-line">
        <span className="grid h-14 w-14 flex-none place-items-center overflow-hidden bg-lq-inner">
          <WithCompanion pet={state.equipped.pet}>
            <CharacterSprite size={56}
              look={{ gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }} />
          </WithCompanion>
        </span>
        <span className="flex min-w-0 flex-col">
          <strong className="truncate font-pixel text-lg leading-tight text-pixel-text">{name}</strong>
          <small className="font-body text-xs text-pixel-blue">LV {p.level} · {p.rank.rank}</small>
          {state.career.character_title && (
            <em className="truncate font-body text-xs not-italic text-pixel-gold">“{state.career.character_title}”</em>
          )}
        </span>
      </Link>

      <div className="flex justify-between gap-2 px-1 font-body text-xs text-lq-meta">
        <span className="inline-flex items-center gap-1"><GameIcon name="coin" size={13} className="text-pixel-gold" />{fmt(p.gold)} gold</span>
        <span className="inline-flex items-center gap-1"><GameIcon name="spark" size={13} className="text-pixel-green" />{fmt(p.skill_points)} poin skill</span>
      </div>

      <nav aria-label="Navigasi utama" className="flex flex-col gap-2.5">
        {NAV_GROUPS.map((g) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            <span className="px-2.5 py-0.5 font-body text-xs font-bold uppercase tracking-[1.6px] text-lq-label">{g.label}</span>
            {g.items.map((item) => {
              const on = path === item.href
              const n = badgeFor(item, state)
              return (
                <Link key={item.href} href={item.href} aria-current={on ? 'page' : undefined}
                  className={cn('flex min-h-10 w-full items-center gap-2.5 border-2 px-2.5 py-[7px] font-body text-sm leading-tight',
                    on ? 'border-pixel-gold bg-pixel-panel text-white shadow-lq-sm' : 'border-transparent text-lq-nav hover:bg-pixel-panel hover:text-white')}>
                  <GameIcon name={item.icon} />
                  <span>{item.label}</span>
                  <Badge n={n} label={`${n} poin skill siap dipakai`} />
                </Link>
              )
            })}
          </div>
        ))}
      </nav>
    </aside>
  )
}

function TopBar({ state, current }: { state: GameState; current: NavItem }) {
  const p = state.progress
  const s = state.streak
  return (
    <header
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b-2 border-pixel-border bg-pixel-bg/85 px-3.5 py-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(240px,360px)] lg:gap-5 lg:px-7 lg:py-3.5">
      <div className="flex min-w-0 flex-col">
        <Kicker>{current.kicker}</Kicker>
        <strong className="truncate font-pixel text-[19px] font-semibold leading-tight text-white lg:text-2xl">{current.title}</strong>
      </div>

      {/* Phones have no sidebar, so gold sits in the top bar there. */}
      <span className="inline-flex items-center gap-1 font-body text-xs font-bold text-pixel-gold lg:hidden" aria-label={`${p.gold} gold`}>
        <GameIcon name="coin" size={14} />{fmt(p.gold)}
      </span>

      <div className="col-span-2 grid grid-cols-2 gap-3.5 lg:col-span-1">
        <GameMeter tone="blue" label={`LV ${p.level} · XP`} ariaLabel="Progres XP level ini"
          valueText={`${fmt(p.xp_into_level)} / ${fmt(p.xp_for_next)}`} value={p.xp_into_level} max={p.xp_for_next} />
        <div className="min-w-0" title={STREAK_COPY[s.status]}>
          <div className="flex justify-between gap-1.5 font-body text-xs text-lq-meta">
            <span className="inline-flex items-center gap-1 font-bold text-pixel-gold">
              <GameIcon name="flame" size={13} />Streak
            </span>
            <b className="font-bold">{s.current} hari</b>
          </div>
          <p className="mt-0.5 flex items-center gap-1 truncate font-body text-xs text-lq-label">
            <GameIcon name="shield" size={12} className="text-pixel-blue" />
            <span>{s.shields}/{s.shield_cap} tameng</span>
            <span className="sr-only"> · {STREAK_COPY[s.status]}</span>
          </p>
        </div>
      </div>
    </header>
  )
}

function TabBar({ path, moreOpen, onMore }: { path: string | null; moreOpen: boolean; onMore: () => void }) {
  const inTabs = TAB_ITEMS.some((t) => t.href === path)
  const tab = (on: boolean) => cn('relative flex min-h-14 flex-col items-center justify-center gap-[3px] border-t-[3px] px-0.5 py-1 font-body text-xs font-semibold',
    on ? 'border-pixel-gold text-pixel-gold' : 'border-transparent text-lq-tab')
  return (
    <nav aria-label="Navigasi utama"
      className="lq-tabbar fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t-2 border-pixel-border bg-lq-side/95 px-1 pb-[calc(4px+env(safe-area-inset-bottom,0px))] pt-1 lg:hidden">
      {TAB_ITEMS.map((t) => {
        const on = path === t.href
        return (
          <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined} className={tab(on)}>
            <GameIcon name={t.icon} size={20} />
            <span>{t.label}</span>
          </Link>
        )
      })}
      <button type="button" onClick={onMore} aria-haspopup="dialog" aria-expanded={moreOpen} className={tab(moreOpen || !inTabs)}>
        <GameIcon name="grid" size={20} />
        <span>Lainnya</span>
      </button>
    </nav>
  )
}

function MoreSheet({ path, state, onClose }: { path: string | null; state: GameState; onClose: () => void }) {
  return (
    <Modal title="Semua Menu" onClose={onClose}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <Kicker>Menu</Kicker>
          <h2 className="font-pixel text-2xl font-semibold text-white">Semua Fitur</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup menu"
          className="grid h-11 w-11 place-items-center border-2 border-pixel-border text-lq-nav hover:border-lq-line hover:text-white">
          <GameIcon name="close" />
        </button>
      </div>
      {NAV_GROUPS.map((g) => (
        <section key={g.label} className="mt-5">
          <h3 className="mb-2 font-pixel text-lg text-white">{g.label}</h3>
          <div className="grid grid-cols-2 gap-2">
            {g.items.map((item) => {
              const on = path === item.href
              const n = badgeFor(item, state)
              return (
                <Link key={item.href} href={item.href} onClick={onClose} aria-current={on ? 'page' : undefined}
                  className={cn('flex min-h-[52px] items-center gap-2.5 border-2 bg-lq-inner px-3 py-2.5 text-left font-body text-sm font-semibold',
                    on ? 'border-pixel-gold text-white' : 'border-pixel-border text-[#E5ECF6] hover:border-pixel-gold')}>
                  <GameIcon name={item.icon} size={18} className="text-pixel-gold" />
                  <span className="min-w-0">{item.label}</span>
                  <Badge n={n} label={`${n} poin skill siap dipakai`} />
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </Modal>
  )
}

/**
 * Menu navigation starts the new page at the top. Next's App Router only scrolls when the new page's first
 * element is off screen (layout-router handlePotentialScroll). Pages that fetch first (Boss, Lamaran,
 * Statistik, Skill, Toko) render a short "Memuat…" line: the browser clamps the old scroll position to that
 * short page, the line is on screen, Next skips the scroll, and the loaded page opens part-way down.
 * Back/forward is left alone so the browser can restore where the player was. Instant, not the site's
 * smooth scroll: the page has just been replaced.
 */
function useScrollTopOnNavigate(path: string | null) {
  const popped = useRef(false)
  const shown = useRef(path)
  useEffect(() => {
    const onPop = () => { popped.current = true }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    if (shown.current === path) return
    shown.current = path
    if (popped.current) { popped.current = false; return }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [path])
}

export function TrackerShell({ children }: { children: React.ReactNode }) {
  const { state } = useGame()
  const path = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  // Stable callbacks: <Modal> re-runs its focus effect whenever onClose changes identity.
  const openMore = useCallback(() => setMoreOpen(true), [])
  const closeMore = useCallback(() => setMoreOpen(false), [])
  useScrollTopOnNavigate(path)

  return (
    <div className="lq-app lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <Sidebar state={state} path={path} />
      <div className="flex min-w-0 flex-col">
        <TopBar state={state} current={navItemFor(path)} />
        <div id="tracker-main" className="mx-auto w-full max-w-[1240px] px-3.5 pb-8 pt-3.5 lg:px-7 lg:pb-11 lg:pt-[22px]">
          {children}
        </div>
      </div>
      <TabBar path={path} moreOpen={moreOpen} onMore={openMore} />
      {moreOpen && <MoreSheet path={path} state={state} onClose={closeMore} />}
      <RewardModal />
      <ToastHost />
    </div>
  )
}
