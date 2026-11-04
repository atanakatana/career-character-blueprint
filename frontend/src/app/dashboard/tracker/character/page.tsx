'use client'

import { AchievementsList } from '@/components/game/AchievementsList'
import { CharacterEquipment } from '@/components/game/CharacterEquipment'
import { CharacterProfile } from '@/components/game/CharacterProfile'
import { CompanionWidget } from '@/components/game/CompanionWidget'

export default function CharacterPage() {
  return (
    <div className="space-y-5">
      <CharacterProfile />
      <CompanionWidget />
      <CharacterEquipment />
      <AchievementsList />
    </div>
  )
}
