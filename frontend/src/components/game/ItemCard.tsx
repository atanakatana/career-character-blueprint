'use client'

import { RARITY_META, SLOT_LABEL, fmt } from '@/lib/game/ui'
import type { ShopItem } from '@/lib/game/types'

export function ItemIcon({ item, size = 48 }: { item: Pick<ShopItem, 'icon' | 'slot' | 'name' | 'rarity'>; size?: number }) {
  const color = RARITY_META[item.rarity].color
  const glyph = ({ weapon: '⚔', armor: '🛡', boots: '👢', helm: '⛑', pet: '🐾' } as Record<string, string>)[item.slot ?? ''] ?? '◈'
  return (
    <div className="flex items-center justify-center bg-pixel-bg border-2 flex-shrink-0" style={{ width: size, height: size, borderColor: color }} aria-hidden>
      {item.icon
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={item.icon} alt="" width={size - 8} height={size - 8} style={{ imageRendering: 'pixelated', objectFit: 'contain', maxHeight: size - 8 }} />
        : <span style={{ fontSize: size * 0.5 }}>{glyph}</span>}
    </div>
  )
}

export function ItemStats({ item }: { item: ShopItem }) {
  return (
    <p className="font-body font-semibold text-label text-pixel-muted">
      {item.total_atk > 0 && <span className="text-pixel-gold">ATK +{item.total_atk} </span>}
      {item.total_guard > 0 && <span className="text-pixel-blue">GUARD +{item.total_guard} </span>}
      {item.forge_level > 0 && <span className="text-pixel-green">(+{item.forge_level}) </span>}
      {item.slot && <span>· {SLOT_LABEL[item.slot]}</span>}
    </p>
  )
}

export function RarityTag({ item }: { item: Pick<ShopItem, 'rarity'> }) {
  const r = RARITY_META[item.rarity]
  return <span className="font-body font-semibold text-label" style={{ color: r.color }}>{r.label.toUpperCase()}</span>
}

export const goldLabel = (n: number) => `◆ ${fmt(n)}`
