'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { ItemIcon, ItemStats, RarityTag } from './ItemCard'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { SLOT_LABEL, fmt } from '@/lib/game/ui'
import type { InventoryView, ShopItem } from '@/lib/game/types'

const SLOTS = ['weapon', 'armor', 'boots', 'helm', 'pet'] as const

/** Equipped slots + the full inventory grid with equip / unequip / forge. */
export function CharacterEquipment() {
  const { setState, toast } = useGame()
  const inv = useAsync<InventoryView>(() => gameApi.inventory())
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState('')

  const act = async (id: string, fn: () => Promise<{ inventory: InventoryView; state: Parameters<typeof setState>[0] }>, ok: string) => {
    setBusy(id); setMsg('')
    try { const r = await fn(); inv.setData(r.inventory); setState(r.state); toast(ok) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal.') }
    finally { setBusy(null) }
  }

  const items = inv.data?.items ?? []
  const bySlot = (s: string) => items.find((i) => i.slot === s && i.equipped)
  const card = (it: ShopItem) => (
    <li key={it.id} className="pixel-panel-subtle p-3 flex gap-3">
      <ItemIcon item={it} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-body font-semibold text-label text-pixel-text truncate">{it.name}{it.forge_level > 0 ? ` +${it.forge_level}` : ''}</p>
        <RarityTag item={it} />
        <ItemStats item={it} />
        <div className="flex flex-wrap gap-2 pt-1">
          <PixelButton size="sm" variant={it.equipped ? 'ghost' : 'secondary'} disabled={busy === it.id}
            onClick={() => act(it.id, () => (it.equipped ? gameApi.unequip(it.id) : gameApi.equip(it.id)), it.equipped ? `${it.name} dilepas` : `${it.name} dipakai`)}>
            {it.equipped ? 'Lepas' : 'Pakai'}
          </PixelButton>
          {it.forge_next_cost != null && (
            <PixelButton size="sm" variant="ghost" disabled={busy === it.id || (inv.data?.gold ?? 0) < it.forge_next_cost}
              title={(inv.data?.gold ?? 0) < it.forge_next_cost ? 'Gold belum cukup' : undefined}
              onClick={() => act(it.id, () => gameApi.forge(it.id), `${it.name} ditempa ke +${it.forge_level + 1}`)} aria-label={`Tempa ${it.name} ke +${it.forge_level + 1} seharga ${it.forge_next_cost} gold`}>
              ⚒ Tempa ◆{fmt(it.forge_next_cost)}
            </PixelButton>
          )}
        </div>
      </div>
    </li>
  )

  return (
    <PixelPanel padding="md" className="space-y-4">
      <h2 className="font-body font-semibold text-label-lg text-pixel-text">Perlengkapan</h2>
      <ul className="grid grid-cols-2 sm:grid-cols-5 gap-2" aria-label="Slot perlengkapan">
        {SLOTS.map((s) => {
          const it = bySlot(s)
          return (
            <li key={s} className="border-2 border-pixel-border p-2 text-center">
              <p className="font-body font-semibold text-label text-pixel-muted mb-1.5">{SLOT_LABEL[s].toUpperCase()}</p>
              {it ? <div className="flex justify-center"><ItemIcon item={it} size={44} /></div>
                  : <div className="h-11 flex items-center justify-center text-pixel-border">—</div>}
              <p className="font-body text-xs text-pixel-text mt-1.5 truncate">{it ? it.name : 'Kosong'}</p>
            </li>
          )
        })}
      </ul>
      {msg && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</p>}
      {inv.loading && !inv.data && <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat…</p>}
      {inv.data && items.length === 0 && <p className="font-body text-sm text-pixel-muted">Inventaris kosong. Kumpulkan gold dari quest lalu belanja di Toko.</p>}
      {items.length > 0 && <ul className="grid gap-2 sm:grid-cols-2" aria-label="Inventaris">{items.map(card)}</ul>}
      {inv.data && <p className="font-body text-xs text-pixel-muted">Tameng Streak: {inv.data.shields} · Tempa menambah +1 ATK (senjata) atau +1 Guard (zirah/sepatu/helm) per tingkat.</p>}
    </PixelPanel>
  )
}
