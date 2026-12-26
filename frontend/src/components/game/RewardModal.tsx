'use client'

import { Modal } from './Modal'
import { CharacterSprite } from './CharacterSprite'
import { ACHIEVEMENT_GOLD, CATEGORY_META, fmt } from '@/lib/game/ui'
import { useGame } from './GameProvider'
import { GameButton, Kicker } from './ui'

/**
 * RPG-style summary after a quest claim: rewards, level-up, boss hit, achievements.
 * Mk42 dialog look (reluma-theme.css .r-portrait-modal / .r-dialog); the portrait slot shows the
 * player's own sprite (Poro is not used yet — see INTEGRATION_PLAN_V2 §4). Every value is from the
 * server's CompleteResult; nothing is computed here.
 */
export function RewardModal() {
  const { reward: r, dismissReward, state } = useGame()
  if (!r) return null
  const cat = r.category ? CATEGORY_META[r.category] : null
  const c = state.character

  return (
    <Modal title="Hadiah quest" onClose={dismissReward} className="max-w-xl">
      <div className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3 border-2 border-pixel-gold bg-[#162334] p-2.5 shadow-[inset_0_0_0_4px_#1c2434] sm:grid-cols-[104px_minmax(0,1fr)] sm:p-3">
        <div className="grid h-[96px] place-items-center border border-[#4DA6FF40] bg-[radial-gradient(ellipse_at_50%_90%,#4DA6FF18,transparent_75%)] sm:h-[112px]">
          <CharacterSprite size={96} label={`Karakter ${c.name ?? ''}`}
            look={{ gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }} />
        </div>
        <div className="min-w-0 pr-1">
          <Kicker className={r.crit ? 'text-pixel-gold' : undefined}>{r.crit ? '✦ Critical! ✦' : 'Quest selesai'}</Kicker>
          <h2 className="mt-1 break-words font-pixel text-[22px] font-semibold leading-tight text-white sm:text-[25px]">{r.title}</h2>
          {cat && <p className="mt-1 font-body text-xs font-bold uppercase tracking-[1.4px]" style={{ color: cat.color }}>{cat.glyph} {cat.label}</p>}
        </div>
      </div>

      {/* Ata's LEVEL UP banner (sprint17), in the Mk42 dialog look. Number in Inter (K3). */}
      {r.leveled_up && (
        <div className="mt-4 border-2 border-pixel-gold bg-[#2a2310] px-4 py-3 text-center motion-safe:animate-pixel-pulse">
          <Kicker>★ Level up ★</Kicker>
          <p className="mt-0.5 font-body text-[26px] font-bold tabular-nums leading-tight text-white">Level {r.level}</p>
          <p className="font-body text-sm text-lq-body">Kamu mendapat 1 poin skill.</p>
        </div>
      )}

      <dl className="my-5 grid grid-cols-3 gap-2 sm:gap-2.5">
        {[['XP', `+${fmt(r.xp)}`, 'text-pixel-gold'], ['Gold', `+${fmt(r.gold)}`, 'text-pixel-gold'], ['Career XP', `+${fmt(r.career_xp)}`, 'text-pixel-blue']].map(([k, v, cls]) => (
          <div key={k} className="flex min-w-0 flex-col gap-0.5 border-2 border-pixel-border bg-lq-inner px-2.5 py-2.5 sm:px-3">
            <dt className="font-body text-xs font-bold uppercase tracking-[1px] text-pixel-muted">{k}</dt>
            {/* Numbers in Inter: Pixelify Sans draws 5≈S, 8≈B, 0≈D. */}
            <dd className={`break-words font-body text-[22px] font-bold tabular-nums leading-tight sm:text-2xl ${cls}`}>{v}</dd>
          </div>
        ))}
      </dl>

      <ul className="space-y-2 font-body text-sm leading-relaxed text-pixel-text">
        {r.ranked_up && <li className="border-2 border-pixel-blue bg-lq-inner px-3.5 py-2.5">★ Pangkat baru: <b>{r.rank}</b></li>}
        {r.streak?.advanced && (
          <li className="border-l-4 border-pixel-gold px-3.5 py-1.5">🔥 Streak {r.streak.current} hari
            {r.streak.shield_used > 0 && ` · ${r.streak.shield_used} tameng terpakai`}
            {r.streak.softened && ' · streak panjangmu hanya turun separuh, bukan nol'}
            {r.streak.shield_earned && ' · +1 Tameng Streak!'}
          </li>
        )}
        {r.boss?.hit && <li className="border-l-4 border-pixel-error px-3.5 py-1.5">⚔ {fmt(r.boss.damage ?? r.boss_damage)} damage ke boss minggu ini ({fmt(r.boss.hp)}/{fmt(r.boss.hp_max)} HP tersisa)</li>}
        {r.boss?.just_defeated && r.boss.reward && (
          <li className="border-2 border-pixel-blue bg-lq-inner px-3.5 py-2.5">☠ <b>Boss tumbang!</b> +{fmt(r.boss.reward.gold)} gold · +{fmt(r.boss.reward.career_xp)} career XP</li>
        )}
        {r.achievements.map((a) => (
          <li key={a.id} className="border-2 border-pixel-blue bg-lq-inner px-3.5 py-2.5">{a.glyph} Pencapaian: <b>{a.name}</b> (+{ACHIEVEMENT_GOLD} gold)</li>
        ))}
      </ul>

      <GameButton className="mt-6 w-full" size="lg" onClick={dismissReward} autoFocus>Lanjutkan</GameButton>
    </Modal>
  )
}
