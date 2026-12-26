'use client'

import { useState } from 'react'
import { ItemIcon, RarityTag } from './ItemCard'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { RARITY_META, SLOT_LABEL, fmt, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { ShopItem, ShopView, Slot } from '@/lib/game/types'
import { GameButton, GamePanel, Kicker, SectionTitle } from './ui'

/*
 * Toko in the Mk42 layout (legacy-base.html renderToko / Ringkas): category tabs, one section per category,
 * two-column item cards with a rarity stripe, the stat change versus what is equipped, and the price on the right.
 * Not carried over: Mk42 tiers (Ata has none), the Tempa tab (forging lives on Karakter), Pecahan (no such system)
 * and the item lore lines (only 22 of 34 items have one; INTEGRATION_PLAN_V2 §8 D5).
 */
const SLOTS: Slot[] = ['weapon', 'armor', 'boots', 'helm', 'pet']
// Tameng Streak (the server's only consumable) is its own panel above the tabs, so there is no "Habis pakai" tab.
const TABS = ['weapon', 'armor', 'boots', 'helm', 'pet', 'all'] as const
type Tab = (typeof TABS)[number]
const TAB_LABEL: Record<Tab, string> = { ...SLOT_LABEL, all: 'Semua' } as Record<Tab, string>
const SLOT_GLYPH: Record<Slot, string> = { weapon: '⚔', armor: '◆', boots: '▼', helm: '⌂', pet: '✧' }

/**
 * Stat change if this item replaced what is equipped in its slot. Display only: the server adds equipped gear
 * ATK/GUARD (incl. forge levels) to the player's stats (game/tracker.py gear_totals, rewards.player_atk), and
 * total_atk / total_guard in the shop view use the same rule, so the difference is exact.
 */
function statChange(item: ShopItem, all: ShopItem[]): { text: string; tone: 'up' | 'down' | 'mixed' | 'even' } | null {
  if (!item.slot || item.slot === 'pet' || item.equipped) return null
  const cur = all.find((x) => x.slot === item.slot && x.equipped)
  const dAtk = item.total_atk - (cur?.total_atk ?? 0)
  const dGuard = item.total_guard - (cur?.total_guard ?? 0)
  const parts = [[dAtk, 'ATK'], [dGuard, 'GUARD']].filter(([d]) => d !== 0).map(([d, k]) => `${(d as number) > 0 ? '+' : '−'}${Math.abs(d as number)} ${k}`)
  const vs = cur ? `vs ${cur.name}${cur.forge_level > 0 ? ` +${cur.forge_level}` : ''}` : 'slot kosong'
  if (!parts.length) return { text: `Setara (${vs})`, tone: 'even' }
  const tone = dAtk >= 0 && dGuard >= 0 ? 'up' : dAtk <= 0 && dGuard <= 0 ? 'down' : 'mixed'
  return { text: `${parts.join(' · ')} (${vs})`, tone }
}
const CHIP_TONE = {
  up: 'border-pixel-green text-pixel-green',
  down: 'border-[#FF8B8B] text-[#FF8B8B]',
  mixed: 'border-pixel-gold text-pixel-gold',
  even: 'border-lq-line text-lq-meta',
}

export function RewardShop() {
  const { setState, toast, toastAchievements } = useGame()
  const shop = useAsync<ShopView>(() => gameApi.shop())
  const history = useAsync(() => gameApi.purchases())
  const [tab, setTab] = useState<Tab>('weapon')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const buy = async (id: string, name: string) => {
    setBusy(id); setMsg('')
    try { const r = await gameApi.buy(id); shop.setData(r.shop); setState(r.state); toast(`${name} dibeli`); toastAchievements(r.achievements); void history.reload() }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal membeli.') }
    finally { setBusy('') }
  }

  const s = shop.data
  if (shop.error) return <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{shop.error}</p>
  if (!s) return <p role="status" className="font-body text-sm text-lq-label">Memuat toko…</p>

  const card = (i: ShopItem) => {
    const change = statChange(i, s.items)
    return (
      <li key={i.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-2.5 border-2 border-l-4 border-pixel-border bg-lq-inner p-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
        style={{ borderLeftColor: RARITY_META[i.rarity].color }}>
        <ItemIcon item={i} size={56} />
        <div className="min-w-0 space-y-1.5">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-body text-[15px] font-bold text-white">{i.name}</span>
            <span className="border px-1.5 py-px" style={{ borderColor: RARITY_META[i.rarity].color }}><RarityTag item={i} /></span>
          </p>
          <p className="font-body text-[13px] leading-relaxed text-lq-body">{i.desc}</p>
          {change && <p className={cn('inline-block border-2 px-2 py-0.5 font-body text-xs font-bold tabular-nums', CHIP_TONE[change.tone])}>{change.text}</p>}
        </div>
        <div className="col-start-2 sm:col-start-auto sm:self-center">
          {i.owned
            ? <p className="font-body text-xs font-bold uppercase tracking-wide text-pixel-green">✓ Dimiliki{i.equipped ? ' · Dipakai' : ''}</p>
            : <GameButton size="sm" disabled={!i.affordable || busy === i.id} onClick={() => buy(i.id, i.name)} className="min-w-[96px] tabular-nums"
                aria-label={`Beli ${i.name} seharga ${i.price} gold${i.affordable ? '' : ' (gold tidak cukup)'}`}>
                ◆ {fmt(i.price)}
              </GameButton>}
        </div>
      </li>
    )
  }

  const section = (slot: Slot) => {
    const items = s.items.filter((i) => i.slot === slot)
    if (!items.length) return null
    return (
      <GamePanel key={slot} as="section" padding="lg" aria-labelledby={`shop-${slot}`} className="space-y-4">
        <SectionTitle id={`shop-${slot}`}>{SLOT_GLYPH[slot]} {SLOT_LABEL[slot]} · {items.length}</SectionTitle>
        <ul className="grid gap-3 lg:grid-cols-2">{items.map(card)}</ul>
      </GamePanel>
    )
  }

  // Streak shield: the one item that protects progress, so it sits above the tabs and is the only gold-framed
  // panel on the page (Mk42: gold marks the thing that should stand out).
  const shield = (
    <GamePanel as="section" variant="highlight" padding="md" aria-labelledby="shop-shield"
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <div className="flex h-14 w-14 items-center justify-center border-2 border-pixel-blue bg-lq-track text-2xl" aria-hidden>🛡</div>
      <div className="min-w-0 space-y-1">
        <span className="block font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold">⛨ Jaga streak-mu</span>
        <h2 id="shop-shield" className="flex flex-wrap items-center gap-x-2">
          <span className="font-body text-[15px] font-bold text-white">{s.shield.name}</span>
          <span className="font-body text-xs font-bold tabular-nums text-lq-meta">({s.shield.owned}/{s.shield.cap})</span>
        </h2>
        <p className="font-body text-[13px] leading-relaxed text-lq-body">{s.shield.desc}</p>
      </div>
      <div className="col-start-2 sm:col-start-auto">
        <GameButton size="sm" variant="alt" className="min-w-[96px] tabular-nums" disabled={!s.shield.affordable || busy === s.shield.id} onClick={() => buy(s.shield.id, s.shield.name)}>
          {s.shield.owned >= s.shield.cap ? 'Penuh' : `Beli ◆${fmt(s.shield.price)}`}
        </GameButton>
      </div>
    </GamePanel>
  )

  const purchases = history.data?.items ?? []
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Kicker>Dunia · Toko</Kicker>
          <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Toko Hadiah</h1>
          <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Belanjakan gold hasil quest-mu. Gold tidak bisa dibeli dengan uang sungguhan.</p>
        </div>
        <span className="flex-none self-start border-2 border-pixel-gold-dark bg-pixel-gold px-3 py-1.5 font-body text-base font-extrabold tabular-nums text-pixel-bg sm:self-end" aria-live="polite">
          ◆ {fmt(s.gold)} <span className="sr-only">gold</span>
        </span>
      </header>

      {shield}

      {/* Category tabs (Mk42): one category at a time keeps the page short; "Semua" shows every section */}
      {/* Phones: equal-width 3×2 grid so the 6 tabs line up (as the Skill Tree chips); from sm up one row. */}
      <div role="group" aria-label="Filter kategori" className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
        {TABS.map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
            className={cn('min-h-11 min-[1000px]:min-h-10 border-2 px-2 py-2 text-center font-body text-sm font-bold sm:px-3.5',
              tab === t ? 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg shadow-lq-btn-sm' : 'border-lq-alt-line bg-lq-alt text-[#EDF1F7] shadow-lq-btn-alt-sm hover:border-lq-line')}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {msg && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</p>}

      {tab === 'all' ? <>{SLOTS.map(section)}</> : section(tab)}

      <GamePanel as="section" padding="none" aria-label="Riwayat belanja">
        <details className="group">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-2 px-4 py-3 font-body text-[15px] font-semibold text-white sm:px-[22px] [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-pixel-gold transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
            Riwayat belanja · {purchases.length}
          </summary>
          <div className="border-t-2 border-pixel-border px-4 py-3 sm:px-[22px]">
            {purchases.length === 0 ? <p className="font-body text-sm text-lq-body">Belum ada pembelian.</p> : (
              <ul>
                {purchases.map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-3 border-b border-pixel-border py-2.5 font-body text-sm last:border-0">
                    <span className="min-w-0 truncate font-semibold text-white">{p.kind === 'forge' ? '⚒ ' : ''}{p.name}</span>
                    <span className="flex-none tabular-nums text-lq-label">−◆{fmt(p.gold)} · {fmtDate(p.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </GamePanel>
    </div>
  )
}
