'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { BOSS_ART, CATEGORY_META, fmt, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import { CharacterSprite, preloadCharacterSprite } from './CharacterSprite'
import { WithCompanion } from './WithCompanion'
import { useGame } from './GameProvider'
import { GameButton, GamePanel, Kicker, SectionTitle, gameButtonVariants } from './ui'
import type { BossInfo, BossView } from '@/lib/game/types'

/** Old 4-frame 32px strip + server tint. Kept for bosses without Mk42 art (blank-canvas). */
function LegacyBossSprite({ boss, anim = 'idle', className }: { boss: BossInfo; anim?: 'idle' | 'hurt'; className?: string }) {
  const reduced = usePrefersReducedMotion()
  return (
    <div role="img" aria-label={`${boss.name} (${boss.tag})`} className={cn('overflow-hidden', className)}>
      <div className="h-full w-full" style={{
        imageRendering: 'pixelated', filter: boss.tint,
        backgroundImage: `url(/game/bosses/${anim}_${boss.sprite}.png)`, backgroundRepeat: 'no-repeat',
        backgroundSize: '400% 100%', backgroundPosition: '0 0',
        // 4 frames at 0 / 33.3 / 66.7 / 100 %: animate to 133.3 % with steps(4) so the last frame is shown too.
        animation: reduced ? undefined : 'lq-boss-strip 0.9s steps(4) infinite',
      }} />
      <style>{'@keyframes lq-boss-strip { from { background-position: 0 0 } to { background-position: 133.333% 0 } }'}</style>
    </div>
  )
}

// Mk42 cast states (reluma-sprites.js murkroot.states): one 96px row per state in a 4×4 sheet.
type SheetAnim = 'idle' | 'hit' | 'defeat'
const SHEET_STATES: Record<SheetAnim, { row: number; fps: number; frames: number[]; loop?: boolean }> = {
  idle:   { row: 0, fps: 5,  frames: [0, 1, 2, 3, 2, 1], loop: true },
  hit:    { row: 2, fps: 10, frames: [0, 1, 2, 3] },
  defeat: { row: 3, fps: 5,  frames: [0, 1, 2, 3] },
}

/**
 * Mk42 boss sheet. `base` is idle or defeat (defeat plays once and holds the last frame); bumping `hitKey`
 * plays the hit row once and returns to `base`. Reduced motion: a still frame (idle 0 / defeat last).
 */
function BossSheetSprite({ sheet, base, hitKey, label, className }: { sheet: string; base: 'idle' | 'defeat'; hitKey: number; label: string; className?: string }) {
  const reduced = usePrefersReducedMotion()
  const [anim, setAnim] = useState<SheetAnim>(base)
  const [i, setI] = useState(0)
  const lastHit = useRef(hitKey)

  useEffect(() => { setAnim(base) }, [base])
  useEffect(() => {
    if (lastHit.current === hitKey) return
    lastHit.current = hitKey
    if (base !== 'defeat') setAnim('hit')
  }, [hitKey, base])

  useEffect(() => {
    const st = SHEET_STATES[anim]
    if (reduced) {
      setI(anim === 'defeat' ? st.frames.length - 1 : 0)
      if (anim === 'hit') setAnim(base)
      return
    }
    let n = 0
    setI(0)
    const t = setInterval(() => {
      n += 1
      if (n < st.frames.length) setI(n)
      else if (st.loop) { n = 0; setI(0) }
      else { clearInterval(t); if (anim === 'hit') setAnim(base) }
    }, 1000 / st.fps)
    return () => clearInterval(t)
  }, [anim, reduced, base])

  const st = SHEET_STATES[anim]
  const col = st.frames[Math.min(i, st.frames.length - 1)]
  return (
    <div role="img" aria-label={label} className={className} style={{
      backgroundImage: `url(${sheet})`, backgroundSize: '400% 400%', backgroundRepeat: 'no-repeat',
      backgroundPosition: `${(col / 3) * 100}% ${(st.row / 3) * 100}%`, imageRendering: 'pixelated',
    }} />
  )
}

/**
 * Small boss portrait for other screens (the Today widget): the Mk42 sheet when the boss has one, else the old
 * strip. `hurt` shows the defeated pose.
 */
export function BossSprite({ boss, anim = 'idle', size = 160 }: { boss: BossInfo; anim?: 'idle' | 'hurt'; size?: number }) {
  const art = BOSS_ART[boss.id]
  const label = `${boss.name} (${boss.tag})`
  return (
    <div style={{ width: size, height: size }}>
      {art
        ? <BossSheetSprite sheet={art.sheet} base={anim === 'hurt' ? 'defeat' : 'idle'} hitKey={0} label={label} className="h-full w-full" />
        : <LegacyBossSprite boss={boss} anim={anim} className="h-full w-full" />}
    </div>
  )
}

/**
 * The move each weapon attacks with: the one its Mk42 art exists for (lpc-attack / lpc-weapons manifests). Mk42's
 * Ringkas arena always plays a slash, which left the spear, bow and staves hanging still while the body swung;
 * Mk42's older arena mapped weapons to moves (legacy-base.html WEAPON_ANIM), and this follows the art.
 */
const ATTACK: Record<string, 'thrust' | 'shoot'> = { 'w-tombak': 'thrust', 'w-arcane': 'thrust', 'w-orb': 'thrust', 'w-busur': 'shoot' }
/** ms per frame so each move fits the 650 ms strike (slash 6, thrust 8, shoot 13 frames). */
const ATTACK_MS = { slash: 70, thrust: 70, shoot: 50 } as const

const MOTES = [[8, 34], [17, 58], [27, 22], [38, 47], [49, 30], [58, 62], [67, 18], [76, 44], [86, 28], [93, 55]]

/**
 * Weekly boss in the Mk42 "Ringkas" layout (reluma-mk35.js renderBoss): arena stage with hero + boss and the
 * HP bar, controls under it, facts aside, collapsible attack log. Ata's rules are untouched: damage still lands
 * when quests are claimed; only "Serangan Pamungkas" is played as an attack here (hero lunge + sword swing,
 * boss hit row, floating damage), decided with Alex. The "BOSS TUMBANG" box stays Ata's (no Mk42 victory modal).
 */
export function BossArena() {
  const { content, setState, state, toast, toastAchievements } = useGame()
  const boss = useAsync<BossView>(() => gameApi.boss())
  const hist = useAsync(() => gameApi.bossHistory())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const reduced = usePrefersReducedMotion()

  // Visual-only attack state
  const arenaRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const bossRef = useRef<HTMLDivElement>(null)
  const [striking, setStriking] = useState(false)
  const [hitPending, setHitPending] = useState(false)
  const [hitKey, setHitKey] = useState(0)
  const [dmg, setDmg] = useState<{ key: number; value: number } | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const c = state.character
  const heroLook = { gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }
  const heroSig = JSON.stringify(heroLook)
  const weapon = state.equipped.weapon
  const attack = (weapon && ATTACK[weapon]) || 'slash'
  // The attack must be ready before the button is pressed, or the first frames arrive late.
  useEffect(() => { if (!reduced) preloadCharacterSprite(heroLook, attack) }, [heroSig, attack, reduced]) // eslint-disable-line react-hooks/exhaustive-deps

  const playStrike = (damage: number) => {
    const ar = arenaRef.current, h = heroRef.current, bs = bossRef.current
    if (ar && h && bs) {
      const hb = h.getBoundingClientRect(), bb = bs.getBoundingClientRect()
      const d = Math.max(24, Math.min(ar.clientWidth * 0.43, bb.left + bb.width * 0.25 - hb.left - hb.width * 0.7))
      ar.style.setProperty('--strike-distance', `${d}px`)
    }
    setStriking(true); setHitPending(true); setDmg({ key: Date.now(), value: damage })
    timers.current.push(
      window.setTimeout(() => { setHitPending(false); setHitKey((k) => k + 1) }, 280),
      window.setTimeout(() => setStriking(false), 650),
      window.setTimeout(() => setDmg(null), 1450),
    )
  }

  const ult = async () => {
    setBusy(true); setMsg('')
    try {
      const r = await gameApi.ultimate()
      if (!reduced && r.hit) playStrike(r.damage ?? 0)
      boss.setData(r.boss_view); setState(r.state)
      // Result as Ata's toast (sprint17); the inline line below is for errors only.
      toast(r.just_defeated && r.reward
        ? `Boss tumbang! +${fmt(r.reward.gold)} gold, +${fmt(r.reward.career_xp)} career XP`
        : `Serangan Pamungkas: ${fmt(r.damage ?? 0)} damage`)
      toastAchievements(r.achievements)
      void hist.reload()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal menyerang.') }
    finally { setBusy(false) }
  }

  const b = boss.data
  if (boss.error) return <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{boss.error}</p>
  if (!b) return <p role="status" className="font-body text-sm text-lq-label">Memuat arena…</p>
  const pct = Math.round((b.hp / Math.max(1, b.hp_max)) * 100)
  const weak = CATEGORY_META[b.boss.weak]
  const art = BOSS_ART[b.boss.id]
  const bossBase: 'idle' | 'defeat' = b.defeated && !hitPending ? 'defeat' : 'idle'

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <Kicker>Utama · Boss</Kicker>
          <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">{b.boss.name}</h1>
          <p className="max-w-[70ch] font-body text-[15px] leading-relaxed text-lq-body">{b.boss.desc}</p>
        </div>
        <span className="flex-none self-start border-2 border-lq-line bg-lq-inner px-3 py-1.5 font-body text-[13px] font-semibold text-lq-meta">
          Minggu {b.week_key} · sisa {b.days_left} hari
        </span>
      </header>

      {/* Facts beside the arena only from 1280px: below that the arena would be squeezed to ~390px. */}
      <div className="grid items-start gap-6 min-[1280px]:grid-cols-[minmax(0,1fr)_300px]">
        {/* The panel is a size container: the stage height and both sprites scale with its width (Mk42 sizes camp
            sprites the same way, with clamp(…cqw…)), so a narrow window shrinks the scene instead of cropping it. */}
        <GamePanel as="section" padding="none" aria-label={`Arena ${b.boss.name}`} className="overflow-hidden [container-type:inline-size]">
          {/* Arena stage (Mk42 .r35-boss-stage) */}
          <div ref={arenaRef} className="relative isolate h-[max(300px,54cqw)] overflow-hidden">
            {art
              ? <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center [image-rendering:pixelated]" style={{ backgroundImage: `url(${art.arena})` }} />
              : <div aria-hidden="true" className="absolute inset-0" style={{ background: `radial-gradient(ellipse at 60% 45%, ${b.boss.color}33, #10141f 70%)` }} />}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(#10141f88,transparent_35%,#10141f66)]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]">
              {MOTES.map(([x, y], n) => (
                <i key={n} className={cn('absolute h-[3px] w-[3px] bg-pixel-gold shadow-[0_0_8px_#f5c542]', reduced ? 'opacity-50' : 'animate-lq-mote')}
                  style={{ left: `${x}%`, top: `${y}%`, animationDelay: `-${n * 0.6}s` }} />
              ))}
            </div>

            <p className="absolute left-4 top-3.5 z-[4] max-w-[70%] font-body text-xs font-bold uppercase tracking-[1.6px] text-[#EAEFFF] [text-shadow:1px_1px_0_#070c13] sm:left-5 sm:top-4">
              {b.boss.tag} · Satu langkah, satu serangan
            </p>
            {b.defeated && (
              <span className="absolute right-4 top-3 z-[4] border-2 border-pixel-green bg-[#10141fd9] px-2.5 py-1 font-body text-xs font-bold uppercase tracking-wide text-pixel-green">
                Area ditaklukkan
              </span>
            )}

            {/* Hero (Mk42 .r35-fighter): faces the boss; bare-handed in Mk42's combat stance, armed in the first frame of
                the weapon's attack. Pamungkas plays that attack (reluma-mk35.js r35Strike timing). An archer shoots
                from where they stand; every other weapon lunges like Mk42. */}
            <div ref={heroRef} className={cn('absolute bottom-[80px] left-[8%] z-[3] text-center', striking && attack !== 'shoot' && 'animate-lq-strike')}>
              {/* The companion stands beside the hero and lunges with them, as in Mk42 (r35-fighter spriteBox). */}
              <WithCompanion pet={heroLook.equipped?.pet} className="mx-auto block w-fit">
                <CharacterSprite look={heroLook} size={192} label={`${c.name ?? 'Karaktermu'}`}
                  // Armed: the ready stance is the attack's first frame, so hand and weapon come from the same strip
                  // (Mk42's 'combat' stance has no weapon art and borrowed a walking frame, hand and blade apart).
                  pose={striking || weapon ? attack : 'combat'} hold={!striking && !!weapon}
                  frameMs={striking ? ATTACK_MS[attack] : 500} loop={!striking}
                  className="!h-[clamp(96px,21cqw,180px)] !w-[clamp(96px,21cqw,180px)]" />
              </WithCompanion>
              <span className="mt-0.5 inline-block max-w-[140px] truncate bg-[#10141fcc] px-1.5 py-0.5 font-body text-xs font-semibold text-[#EAEFFF]">{c.name}</span>
            </div>

            {/* Boss (Mk42 .r35-enemy) */}
            <div ref={bossRef} className="absolute bottom-[80px] right-[3%] z-[2] h-[clamp(150px,34cqw,288px)] w-[clamp(150px,34cqw,288px)]">
              {art
                ? <BossSheetSprite sheet={art.sheet} base={bossBase} hitKey={hitKey} label={`${b.boss.name} (${b.boss.tag})${b.defeated ? ', tumbang' : ''}`} className="h-full w-full" />
                : <LegacyBossSprite boss={b.boss} anim={b.defeated ? 'hurt' : 'idle'} className="h-full w-full" />}
            </div>

            {dmg && (
              <div key={dmg.key} aria-hidden="true"
                className="pointer-events-none absolute right-[14%] top-[20%] z-[8] animate-lq-dmg font-body text-[26px] font-extrabold tabular-nums text-[#FFE69F] [text-shadow:2px_2px_0_#070c13]">
                −{fmt(dmg.value)}
              </div>
            )}

            {/* HP (Mk42 .r-health) */}
            <div className="absolute inset-x-3 bottom-3 z-[5] border-2 border-[#ffffff26] bg-[#10141fd9] px-3.5 py-2.5 sm:inset-x-5 sm:bottom-4">
              <div className="flex items-baseline justify-between gap-3 font-body text-[13px]">
                <strong className="truncate font-bold text-white">{b.boss.name}</strong>
                <span className="flex-none font-bold tabular-nums text-lq-meta">{fmt(b.hp)} / {fmt(b.hp_max)}</span>
              </div>
              <div className="mt-1.5 h-2.5 border border-lq-line bg-lq-track" role="progressbar" aria-label="HP boss"
                aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full motion-safe:transition-[width] motion-safe:duration-500"
                  style={{ width: `${pct}%`, background: b.boss.color, transitionDelay: striking ? '280ms' : undefined }} />
              </div>
            </div>
          </div>

          {/* Controls (Mk42 .r35-battle-controls): only Ata's daily ultimate; no Serang/muatan */}
          <div className="space-y-3 border-t-2 border-pixel-border px-4 py-4 sm:px-[22px] sm:py-5">
            {b.defeated ? (
              <div role="status" className="border-2 border-pixel-gold bg-[#2A2414] px-4 py-3.5 text-center">
                <p className="font-pixel text-[22px] font-semibold text-pixel-gold">☠ Boss tumbang</p>
                {b.reward && <p className="mt-1 font-body text-sm font-semibold text-white">Hadiah: +{fmt(b.reward.gold)} gold · +{fmt(b.reward.career_xp)} career XP</p>}
                <p className="mt-1 font-body text-[13px] leading-relaxed text-[#F3E3B5]">Boss baru datang Senin depan. Quest tambahan tetap menambah progres karaktermu.</p>
              </div>
            ) : (
              <>
                <GameButton size="lg" className="w-full" disabled={busy || !b.ultimate.available} onClick={ult}>
                  ⚔ Serangan Pamungkas (~{fmt(b.ultimate.damage)})
                </GameButton>
                <p className="font-body text-xs leading-relaxed text-[#9EB3CD]">
                  {b.ultimate.available ? 'Sekali sehari. Tidak memberi XP.' : 'Sudah dipakai hari ini.'} · ATK-mu {b.player_atk}.
                  {' '}Setiap quest yang kamu klaim otomatis melukai boss.
                </p>
              </>
            )}
            {msg && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</p>}
          </div>
        </GamePanel>

        {/* Facts aside (Mk42 .r35-boss-aside, without Poro) */}
        <GamePanel as="aside" padding="lg" aria-labelledby="boss-facts-title" className="space-y-4">
          <SectionTitle id="boss-facts-title">Petunjuk</SectionTitle>
          <dl className="border-t border-[#3C4C66] font-body text-[13px]">
            {[
              ['Kelemahan', <span key="w" style={{ color: weak.color }}>{weak.glyph} {weak.label} · ×1,8</span>],
              ['Bonus minggu ini', b.modifier.name],
              ['Pamungkas', `~${fmt(b.ultimate.damage)} damage`],
              ['Damage minggu ini', `${fmt(b.damage_total)} · ${b.hits} serangan`],
              ['ATK-mu', b.player_atk],
            ].map(([k, v]) => (
              <div key={k as string} className="flex justify-between gap-3 border-b border-pixel-border py-2.5">
                <dt className="text-[#AEBDD0]">{k}</dt>
                <dd className="text-right font-bold tabular-nums text-pixel-gold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="font-body text-sm leading-relaxed text-lq-body">
            Quest kategori <b style={{ color: weak.color }}>{weak.label}</b> memberi damage ×1,8. {b.boss.hint}
          </p>
          <p className="font-body text-xs leading-relaxed text-lq-label"><b className="text-lq-meta">{b.modifier.name}:</b> {b.modifier.desc}</p>
          <Link href="/dashboard/tracker" className={cn(gameButtonVariants({ variant: 'ghost', size: 'md' }), 'w-full')}>Cari quest ringan</Link>
        </GamePanel>
      </div>

      {/* Attack log (Mk42 .r35-battle-log: collapsed <details>) */}
      <GamePanel as="section" padding="none" aria-label="Riwayat serangan">
        <details className="group">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-2 px-4 py-3 font-body text-[15px] font-semibold text-white sm:px-[22px] [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-pixel-gold transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
            Riwayat serangan · {b.hits} kali
          </summary>
          <div className="border-t-2 border-pixel-border px-4 py-3 sm:px-[22px]">
            {b.log.length === 0 ? <p className="font-body text-sm text-lq-body">Belum ada serangan. Selesaikan quest untuk melukai boss.</p> : (
              <ul>
                {b.log.map((h, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 border-b border-pixel-border py-2.5 last:border-0">
                    <span className="min-w-0">
                      <span className="block truncate font-body text-sm font-semibold text-white">{h.crit ? '✦ ' : ''}{h.q}</span>
                      <span className="font-body text-xs text-lq-label">{fmtDate(h.date, { weekday: 'short', day: 'numeric', month: 'short' })}{h.crit ? ' · Critical' : ''}</span>
                    </span>
                    <span className="flex-none font-body text-[15px] font-bold tabular-nums text-[#FF8B8B]">−{fmt(h.d)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </GamePanel>

      <GamePanel as="section" padding="lg" aria-labelledby="boss-hist-title" className="space-y-3">
        <SectionTitle id="boss-hist-title">☠ Riwayat boss</SectionTitle>
        {!hist.data || hist.data.items.length <= 1 ? <p className="font-body text-sm text-lq-body">Riwayat muncul setelah minggu pertamamu berlalu.</p> : (
          <ul>
            {hist.data.items.filter((h) => h.week_key !== b.week_key).map((h) => (
              <li key={h.week_key} className="flex items-baseline justify-between gap-3 border-b border-pixel-border py-2.5 font-body text-sm last:border-0">
                <span className="min-w-0 truncate"><span className="text-lq-label">{h.week_key}</span> · <span className="font-semibold text-white">{h.boss_name}</span></span>
                <span className={cn('flex-none font-bold', h.defeated ? 'text-pixel-green' : 'text-lq-label')}>
                  {h.defeated ? '☠ Tumbang' : `${Math.round((1 - h.hp / h.hp_max) * 100)}% damage`}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="font-body text-xs leading-relaxed text-lq-label">Level {state.progress.level}: HP boss disesuaikan dengan ritme 14 hari terakhirmu, dan selalu bisa dikalahkan dengan satu quest kecil per hari.</p>
      </GamePanel>
      <span className="sr-only">{content.bosses.length} boss berotasi tiap minggu</span>
    </div>
  )
}
