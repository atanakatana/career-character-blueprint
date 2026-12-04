'use client'

import { Modal } from './Modal'
import { PixelButton } from '@/components/ui/PixelButton'
import { CATEGORY_META, fmt } from '@/lib/game/ui'
import { useGame } from './GameProvider'

/** RPG-style summary after a quest claim: rewards, level-up, boss hit, achievements. */
export function RewardModal() {
  const { reward: r, dismissReward } = useGame()
  if (!r) return null
  const cat = r.category ? CATEGORY_META[r.category] : null

  return (
    <Modal title="Hadiah quest" onClose={dismissReward} className="text-center">
      <p className="font-body font-semibold text-label text-pixel-gold uppercase tracking-widest">
        {r.crit ? '✦ CRITICAL! ✦' : 'Quest selesai'}
      </p>
      <h2 className="font-pixel text-lg text-pixel-text mt-1">{r.title}</h2>
      {cat && <p className="font-body font-semibold text-label mt-1" style={{ color: cat.color }}>{cat.glyph} {cat.label}</p>}

      {r.leveled_up && (
        <div className="mt-4 border-2 border-pixel-gold bg-[#2a2310] px-4 py-3 space-y-1 motion-safe:animate-pixel-pulse">
          <p className="font-press text-xs text-pixel-gold">★ LEVEL UP ★</p>
          <p className="font-press text-2xl text-pixel-text">LEVEL {r.level}</p>
          <p className="font-body text-sm text-pixel-muted">Kamu mendapat 1 poin skill.</p>
        </div>
      )}

      <dl className="grid grid-cols-3 gap-2 my-5">
        {[['XP', `+${fmt(r.xp)}`, 'text-pixel-gold'], ['Gold', `+${fmt(r.gold)}`, 'text-pixel-gold'], ['Career XP', `+${fmt(r.career_xp)}`, 'text-pixel-blue']].map(([k, v, c]) => (
          <div key={k} className="pixel-panel-subtle p-3">
            <dt className="font-body font-semibold text-label text-pixel-muted">{k}</dt>
            <dd className={`font-body font-semibold text-label-lg mt-1 ${c}`}>{v}</dd>
          </div>
        ))}
      </dl>

      <ul className="space-y-2 text-left font-body text-sm text-pixel-text">
        {r.ranked_up && <li className="pixel-panel-accent p-3">★ Pangkat baru: <b>{r.rank}</b></li>}
        {r.streak?.advanced && (
          <li>🔥 Streak {r.streak.current} hari
            {r.streak.shield_used > 0 && ` · ${r.streak.shield_used} tameng terpakai`}
            {r.streak.softened && ' · streak panjangmu hanya turun separuh, bukan nol'}
            {r.streak.shield_earned && ' · +1 Tameng Streak!'}
          </li>
        )}
        {r.boss?.hit && <li>⚔ {fmt(r.boss.damage ?? r.boss_damage)} damage ke boss minggu ini ({fmt(r.boss.hp)}/{fmt(r.boss.hp_max)} HP tersisa)</li>}
        {r.boss?.just_defeated && r.boss.reward && (
          <li className="pixel-panel-accent p-3">☠ <b>Boss tumbang!</b> +{fmt(r.boss.reward.gold)} gold · +{fmt(r.boss.reward.career_xp)} career XP</li>
        )}
        {r.achievements.map((a) => (
          <li key={a.id} className="pixel-panel-accent p-3">{a.glyph} Pencapaian: <b>{a.name}</b> (+{25} gold)</li>
        ))}
      </ul>

      <PixelButton variant="primary" className="w-full mt-6" onClick={dismissReward} autoFocus>Lanjutkan</PixelButton>
    </Modal>
  )
}
