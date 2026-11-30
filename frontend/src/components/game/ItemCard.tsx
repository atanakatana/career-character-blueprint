'use client'

import { useEffect, useState } from 'react'
import { RARITY_META, SLOT_LABEL, fmt } from '@/lib/game/ui'
import type { ShopItem } from '@/lib/game/types'
import { gearIconUrl, type GearSlot } from './CharacterSprite'
import { useGame } from './GameProvider'

const GLYPH: Record<string, string> = { weapon: '⚔', armor: '🛡', boots: '👢', helm: '⛑', pet: '🐾' }
const isGear = (slot: ShopItem['slot']): slot is GearSlot => slot === 'armor' || slot === 'boots' || slot === 'helm'

export function ItemIcon({ item, size = 48 }: { item: Pick<ShopItem, 'id' | 'icon' | 'slot' | 'name' | 'rarity'>; size?: number }) {
  const color = RARITY_META[item.rarity].color
  const glyph = GLYPH[item.slot ?? ''] ?? '◈'
  return (
    <div className="flex flex-shrink-0 items-center justify-center border-2 bg-lq-track" style={{ width: size, height: size, borderColor: color }} aria-hidden>
      {item.icon
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={item.icon} alt="" width={size - 8} height={size - 8} style={{ imageRendering: 'pixelated', objectFit: 'contain', maxHeight: size - 8 }} />
        : isGear(item.slot)
          ? <GearIcon id={item.id} slot={item.slot} size={size} glyph={glyph} />
          : <span style={{ fontSize: size * 0.5 }}>{glyph}</span>}
    </div>
  )
}

/** Armour/boots/helm have no icon file: draw it from the item's LPC layers (see gearIconUrl). Glyph until ready. */
function GearIcon({ id, slot, size, glyph }: { id: string; slot: GearSlot; size: number; glyph: string }) {
  const { state } = useGame()
  const gender = state.character.gender
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setSrc(null)
    gearIconUrl(id, slot, gender).then((u) => { if (live) setSrc(u) }).catch(() => undefined)
    return () => { live = false }
  }, [id, slot, gender])
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" data-gear-icon={id} width={size - 8} height={size - 8} style={{ imageRendering: 'pixelated' }} />
    : <span style={{ fontSize: size * 0.5 }}>{glyph}</span>
}

export function ItemStats({ item }: { item: ShopItem }) {
  return (
    <p className="font-body text-xs font-semibold text-lq-label">
      {item.total_atk > 0 && <span className="text-pixel-gold">ATK +{item.total_atk} </span>}
      {item.total_guard > 0 && <span className="text-pixel-blue">GUARD +{item.total_guard} </span>}
      {item.forge_level > 0 && <span className="text-pixel-green">(+{item.forge_level}) </span>}
      {item.slot && <span>· {SLOT_LABEL[item.slot]}</span>}
    </p>
  )
}

export function RarityTag({ item }: { item: Pick<ShopItem, 'rarity'> }) {
  const r = RARITY_META[item.rarity]
  return <span className="font-body text-xs font-bold uppercase tracking-wide" style={{ color: r.color }}>{r.label}</span>
}

export const goldLabel = (n: number) => `◆ ${fmt(n)}`
