'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { ItemIcon, ItemStats, RarityTag } from './ItemCard'
import { useGame } from './GameProvider'
import { PageHeader } from './PageHeader'
import { Icon } from './icons'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { RARITY_META, SLOT_LABEL, fmt, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { ShopView } from '@/lib/game/types'

const FILTERS = ['all', 'weapon', 'armor', 'boots', 'helm', 'pet'] as const

export function RewardShop() {
  const { setState, toast } = useGame()
  const shop = useAsync<ShopView>(() => gameApi.shop())
  const history = useAsync(() => gameApi.purchases())
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const buy = async (id: string, name: string) => {
    setBusy(id); setMsg('')
    try { const r = await gameApi.buy(id); shop.setData(r.shop); setState(r.state); toast(`${name} dibeli`); void history.reload() }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal membeli.') }
    finally { setBusy('') }
  }

  const s = shop.data
  if (shop.error) return <p role="alert" className="font-body font-semibold text-label text-pixel-error">{shop.error}</p>
  if (!s) return <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat toko…</p>
  const items = s.items.filter((i) => filter === 'all' || i.slot === filter)

  return (
    <div className="space-y-5">
      <PageHeader icon="shop" kicker="Dunia" title="Toko Hadiah" subtitle="Belanjakan gold hasil quest-mu. Gold tidak bisa dibeli dengan uang sungguhan.">
        <span className="inline-flex items-center gap-2 px-3 py-2 border-2 border-pixel-gold text-pixel-gold font-body font-semibold text-label-lg" aria-live="polite" aria-label={`${s.gold} gold`}>
          <Icon name="coin" size={18} />{fmt(s.gold)}
        </span>
      </PageHeader>

      <PixelPanel padding="md" className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 font-body font-semibold text-label-lg text-pixel-text"><Icon name="shield" size={16} className="text-pixel-blue" />{s.shield.name} <span className="text-pixel-muted">({s.shield.owned}/{s.shield.cap})</span></p>
          <p className="font-body text-xs text-pixel-muted">{s.shield.desc}</p>
        </div>
        <PixelButton size="sm" variant="secondary" disabled={!s.shield.affordable || busy === s.shield.id} onClick={() => buy(s.shield.id, s.shield.name)}>
          {s.shield.owned >= s.shield.cap ? 'Penuh' : `Beli ◆${fmt(s.shield.price)}`}
        </PixelButton>
      </PixelPanel>

      <div role="group" aria-label="Filter kategori" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={cn('px-3 py-2 min-h-touch-sm max-lg:min-h-touch border-2 font-body font-semibold text-label', filter === f ? 'border-pixel-gold text-pixel-gold bg-pixel-panel shadow-pixel-sm' : 'border-pixel-border text-pixel-muted hover:text-pixel-text')}>
            {f === 'all' ? 'Semua' : SLOT_LABEL[f]}
          </button>
        ))}
      </div>
      {msg && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</p>}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i.id} className={cn('pixel-panel-subtle p-3 flex gap-3 border-t-4', i.owned && 'bg-[#16231f]')} style={{ borderTopColor: RARITY_META[i.rarity].color }}>
            <ItemIcon item={i} size={56} />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-body font-semibold text-label text-pixel-text">{i.name}</p>
              <RarityTag item={i} />
              <ItemStats item={i} />
              <p className="font-body text-xs text-pixel-muted">{i.desc}</p>
              {i.owned
                ? <p className="font-body font-semibold text-label text-pixel-green">✓ DIMILIKI{i.equipped ? ' · DIPAKAI' : ''}</p>
                : <PixelButton size="sm" variant="primary" disabled={!i.affordable || busy === i.id} onClick={() => buy(i.id, i.name)}
                    aria-label={`Beli ${i.name} seharga ${i.price} gold${i.affordable ? '' : ' (gold tidak cukup)'}`}>
                    ◆ {fmt(i.price)}
                  </PixelButton>}
            </div>
          </li>
        ))}
      </ul>

      <PixelPanel padding="md" className="space-y-2">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Riwayat belanja</h2>
        {!history.data || history.data.items.length === 0 ? <p className="font-body text-sm text-pixel-muted">Belum ada pembelian.</p> : (
          <ul className="space-y-1">
            {history.data.items.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 font-body text-sm border-b border-pixel-border pb-1">
                <span>{p.kind === 'forge' ? '⚒ ' : ''}{p.name}</span>
                <span className="text-pixel-muted whitespace-nowrap">−◆{fmt(p.gold)} · {fmtDate(p.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </PixelPanel>
    </div>
  )
}
