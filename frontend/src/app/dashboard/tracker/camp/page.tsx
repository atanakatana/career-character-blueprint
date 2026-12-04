'use client'

import { useEffect } from 'react'
import { CampScene } from '@/components/game/CampScene'
import { PageHeader } from '@/components/game/PageHeader'
import { useGame } from '@/components/game/GameProvider'
import { PixelPanel } from '@/components/ui/PixelPanel'

export default function CampPage() {
  const { state, refresh } = useGame()
  const c = state.character
  const w = state.world

  // Arrivals are time-based, so re-read the state when the camp is opened.
  useEffect(() => { refresh().catch(() => {}) }, [refresh])

  const hours = (h: number) => (h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24 ? `${h % 24} jam` : ''}`.trim() : `${h} jam`)

  return (
    <div className="space-y-5">
      <PageHeader icon="camp" kicker="Dunia" title="Camp"
        subtitle="Tempat pulangmu. Penghuninya bertambah seiring kamu bertahan dan menyelesaikan quest." />

      <CampScene world={w} heroName={c.name}
        hero={{ gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }} />

      <PixelPanel variant="subtle" padding="md" className="grid gap-4 sm:grid-cols-3">
        <Stat label="Tahap camp" value={w.stage.name} />
        <Stat label="Hari di camp" value={String(w.days_since_start)} num />
        <Stat label="Quest selesai" value={String(w.quests_done)} num />
        <div className="sm:col-span-3 space-y-1 font-body text-sm text-pixel-muted">
          {w.arriving.map((a) => (
            <p key={a.id}><span className="text-pixel-text font-semibold">{a.name}</span> ({a.role}) tiba sekitar {hours(a.hours_left)} lagi{a.quests_left > 0 ? ` dan setelah ${a.quests_left} quest lagi` : ''}.</p>
          ))}
          {w.next_stage
            ? <p>Tahap berikutnya, <span className="text-pixel-text font-semibold">{w.next_stage.name}</span>, terbuka setelah {w.next_stage.days_left} hari lagi dan {w.next_stage.quests_left} quest lagi.</p>
            : <p>Camp ini belum punya tahap lanjutan. Tahap baru akan muncul di sini saat tersedia.</p>}
        </div>
      </PixelPanel>
    </div>
  )
}

function Stat({ label, value, num }: { label: string; value: string; num?: boolean }) {
  return (
    <div>
      <p className="font-body font-semibold text-label uppercase tracking-widest text-pixel-muted">{label}</p>
      <p className={num ? 'font-press text-press-xl text-pixel-gold' : 'font-pixel text-xl text-pixel-text'}>{value}</p>
    </div>
  )
}
