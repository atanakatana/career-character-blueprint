'use client'

import { useState } from 'react'
import { ItemIcon, ItemStats, RarityTag } from './ItemCard'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { SLOT_LABEL, fmt } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { AchievementRef, InventoryView, ShopItem } from '@/lib/game/types'
import { GameButton, GamePanel, SectionTitle } from './ui'

const SLOTS = ['weapon', 'armor', 'boots', 'helm', 'pet'] as const
const SLOT_GLYPH: Record<(typeof SLOTS)[number], string> = { weapon: '⚔', armor: '◆', boots: '▼', helm: '⌂', pet: '✧' }

/** Equipped slots + the full inventory grid with equip / unequip / forge. */
export function CharacterEquipment() {
  const { setState, toast, toastAchievements } = useGame()
  const inv = useAsync<InventoryView>(() => gameApi.inventory())
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState('')

  const act = async (id: string, fn: () => Promise<{ inventory: InventoryView; state: Parameters<typeof setState>[0]; achievements?: AchievementRef[] }>, ok: string) => {
    setBusy(id); setMsg('')
    try { const r = await fn(); inv.setData(r.inventory); setState(r.state); toast(ok); toastAchievements(r.achievements) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal.') }
    finally { setBusy(null) }
  }

  const items = inv.data?.items ?? []
  const bySlot = (s: string) => items.find((i) => i.slot === s && i.equipped)
  const card = (it: ShopItem) => (
    <li key={it.id} className={cn('flex gap-3 border-2 bg-lq-inner p-3', it.equipped ? 'border-pixel-gold' : 'border-pixel-border')}>
      <ItemIcon item={it} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate font-body text-[15px] font-bold text-white">{it.name}{it.forge_level > 0 ? ` +${it.forge_level}` : ''}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <RarityTag item={it} />
          {it.equipped && <span className="font-body text-xs font-bold uppercase tracking-wide text-pixel-gold">· Terpasang</span>}
        </div>
        <ItemStats item={it} />
        <div className="flex flex-wrap gap-2 pt-1.5">
          <GameButton size="sm" variant={it.equipped ? 'ghost' : 'alt'} disabled={busy === it.id}
            onClick={() => act(it.id, () => (it.equipped ? gameApi.unequip(it.id) : gameApi.equip(it.id)), it.equipped ? `${it.name} dilepas` : `${it.name} dipakai`)}>
            {it.equipped ? 'Lepas' : 'Pakai'}
          </GameButton>
          {it.forge_next_cost != null && (
            <GameButton size="sm" variant="ghost" disabled={busy === it.id || (inv.data?.gold ?? 0) < it.forge_next_cost}
              title={(inv.data?.gold ?? 0) < it.forge_next_cost ? 'Gold belum cukup' : undefined}
              onClick={() => act(it.id, () => gameApi.forge(it.id), `${it.name} ditempa ke +${it.forge_level + 1}`)} aria-label={`Tempa ${it.name} ke +${it.forge_level + 1} seharga ${it.forge_next_cost} gold`}>
              ⚒ Tempa ◆{fmt(it.forge_next_cost)}
            </GameButton>
          )}
        </div>
      </div>
    </li>
  )

  return (
    <GamePanel as="section" padding="lg" aria-labelledby="ch-gear-title" className="space-y-4">
      <SectionTitle id="ch-gear-title">⚔ Perlengkapan</SectionTitle>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Slot perlengkapan">
        {SLOTS.map((s) => {
          const it = bySlot(s)
          return (
            <li key={s} className={cn('border-2 bg-lq-inner p-2.5 text-center', it ? 'border-lq-line' : 'border-dashed border-[#3D506B]')}>
              <p className="mb-2 font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">{SLOT_GLYPH[s]} {SLOT_LABEL[s]}</p>
              {it ? <div className="flex justify-center"><ItemIcon item={it} size={44} /></div>
                  : <div className="flex h-11 items-center justify-center font-body text-lq-label" aria-hidden="true">—</div>}
              <p className={cn('mt-2 truncate font-body text-[13px]', it ? 'font-semibold text-white' : 'text-lq-label')}>{it ? it.name : 'Kosong'}</p>
            </li>
          )
        })}
      </ul>
      {msg && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</p>}
      {inv.loading && !inv.data && <p role="status" className="font-body text-sm text-lq-label">Memuat…</p>}
      {inv.data && items.length === 0 && (
        <div className="border-2 border-dashed border-[#3D506B] bg-[#142030] px-4 py-5">
          <strong className="block font-pixel text-xl text-pixel-gold">Inventaris kosong</strong>
          <p className="mt-1 font-body text-sm leading-relaxed text-[#BCC9DC]">Kumpulkan gold dari quest lalu belanja di Toko.</p>
        </div>
      )}
      {items.length > 0 && <ul className="grid gap-3 sm:grid-cols-2" aria-label="Inventaris">{items.map(card)}</ul>}
      {inv.data && <p className="font-body text-xs leading-relaxed text-lq-label">Tameng Streak: {inv.data.shields} · Tempa menambah +1 ATK (senjata) atau +1 Guard (zirah/sepatu/helm) per tingkat.</p>}
    </GamePanel>
  )
}
