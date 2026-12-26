'use client'

import { useEffect } from 'react'
import { CampScene } from '@/components/game/CampScene'
import { useGame } from '@/components/game/GameProvider'
import { GamePanel, Kicker, SectionTitle } from '@/components/game/ui'
import { cn } from '@/lib/utils'

/*
 * Camp page. Data and rules are Ata's (state.world, derived on the server); reskin-v2 gives it the Mk42 page
 * pattern. Size: the 3:2 map used to fill the content width, so on a 1920×1080 screen it was taller than the
 * window. Now its width is capped by the window height (whole map in view under the bars), and from 1360 px the
 * camp facts sit in a 300 px column beside it, like Mk42's camp and the Hari Ini widgets.
 */
export default function CampPage() {
  const { state, refresh } = useGame()
  const c = state.character
  const w = state.world

  // Arrivals are time-based, so re-read the state when the camp is opened.
  useEffect(() => { refresh().catch(() => {}) }, [refresh])

  const hours = (h: number) => (h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24 ? `${h % 24} jam` : ''}`.trim() : `${h} jam`)

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <Kicker>Dunia · Camp</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Camp</h1>
        <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Tempat pulangmu. Penghuninya bertambah seiring kamu bertahan dan menyelesaikan quest.</p>
      </header>

      <div className="grid items-start gap-5 min-[1360px]:grid-cols-[minmax(0,1fr)_300px]">
        {/* Map height ≤ window minus the bars: width = that × 3/2 (plus the panel's bars, ~92 px). */}
        <div className="mx-auto w-full max-w-[max(320px,calc((100dvh-330px)*1.5))]">
          <CampScene world={w} heroName={c.name} timezone={state.timezone}
            hero={{ gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }} />
        </div>

        <GamePanel as="section" padding="lg" aria-labelledby="camp-facts" className="space-y-4">
          <SectionTitle id="camp-facts">✦ Perkembangan camp</SectionTitle>
          {/* Phones: the stage name gets its own row (in a third of 390 px it broke mid-word), the two numbers below it. */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] min-[1360px]:grid-cols-1 min-[1360px]:gap-0 min-[1360px]:divide-y-2 min-[1360px]:divide-dashed min-[1360px]:divide-pixel-border">
            <Fact label="Tahap camp" value={w.stage.name} className="col-span-2 sm:col-span-1" />
            <Fact label="Hari di camp" value={String(w.days_since_start)} num />
            <Fact label="Quest selesai" value={String(w.quests_done)} num />
          </dl>
          <div className="space-y-2 border-t-2 border-dashed border-pixel-border pt-4 font-body text-[13px] leading-relaxed text-lq-body">
            {w.arriving.map((a) => (
              <p key={a.id}><b className="text-white">{a.name}</b> ({a.role}) tiba sekitar {hours(a.hours_left)} lagi{a.quests_left > 0 ? ` dan setelah ${a.quests_left} quest lagi` : ''}.</p>
            ))}
            {w.next_stage
              ? <p>Tahap berikutnya, <b className="text-white">{w.next_stage.name}</b>, terbuka setelah {w.next_stage.days_left} hari lagi dan {w.next_stage.quests_left} quest lagi.</p>
              : <p>Camp ini belum punya tahap lanjutan. Tahap baru akan muncul di sini saat tersedia.</p>}
          </div>
        </GamePanel>
      </div>
    </div>
  )
}

/** Numbers in bold Inter (K3): Pixelify Sans draws 5/8/0 like S/B/D. */
function Fact({ label, value, num, className }: { label: string; value: string; num?: boolean; className?: string }) {
  return (
    <div className={cn('min-w-0 min-[1360px]:py-2.5', className)}>
      <dt className="font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">{label}</dt>
      <dd className={num ? 'mt-0.5 font-body text-2xl font-extrabold tabular-nums text-pixel-gold' : 'mt-0.5 break-words font-pixel text-xl font-semibold leading-tight text-white'}>{value}</dd>
    </div>
  )
}
