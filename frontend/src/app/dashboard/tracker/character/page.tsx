'use client'

import { AchievementsList } from '@/components/game/AchievementsList'
import { CharacterEquipment } from '@/components/game/CharacterEquipment'
import { CareerBlueprintPanel, CharacterAttributes, CharacterProfile } from '@/components/game/CharacterProfile'
import { CompanionWidget } from '@/components/game/CompanionWidget'
import { Kicker } from '@/components/game/ui'

export default function CharacterPage() {
  return (
    <div className="space-y-6">
      <header>
        <Kicker>Dunia · Karakter</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Karakter</h1>
        <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Rupa, perlengkapan, dan perkembangan petualangmu.</p>
      </header>
      <CharacterProfile />
      <CharacterAttributes />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <CompanionWidget />
        <CareerBlueprintPanel />
      </div>
      <CharacterEquipment />
      <AchievementsList />
    </div>
  )
}
