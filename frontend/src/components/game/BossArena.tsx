'use client'

import { useEffect, useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, fmt } from '@/lib/game/ui'
import { useGame } from './GameProvider'
import { cn } from '@/lib/utils'
import type { BossInfo, BossView } from '@/lib/game/types'

/** 4-frame 32px strip scaled up; stays on frame 0 when motion is reduced. */
export function BossSprite({ boss, anim = 'idle', size = 160 }: { boss: BossInfo; anim?: 'idle' | 'attack' | 'hurt'; size?: number }) {
  const reduced = usePrefersReducedMotion()
  return (
    <div role="img" aria-label={`${boss.name} (${boss.tag})`} style={{ width: size, height: size, overflow: 'hidden' }}>
      <div style={{
        width: size, height: size, imageRendering: 'pixelated', filter: boss.tint,
        backgroundImage: `url(/game/bosses/${anim}_${boss.sprite}.png)`, backgroundRepeat: 'no-repeat',
        backgroundSize: `${size * 4}px ${size}px`,
        animation: reduced ? undefined : `boss-frames 0.9s steps(4) infinite`,
        ['--boss-w' as string]: `${size * 4}px`,
      }} />
      <style>{`@keyframes boss-frames { from { background-position: 0 0 } to { background-position: calc(var(--boss-w) * -1) 0 } }`}</style>
    </div>
  )
}

export function BossArena() {
  const { content, setState, state, toast } = useGame()
  const boss = useAsync<BossView>(() => gameApi.boss())
  const hist = useAsync(() => gameApi.bossHistory())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  // Transient hit feedback: the boss flinches (hurt strip) and the damage number rises for ~1s.
  const [strike, setStrike] = useState<{ id: number; dmg: number } | null>(null)
  useEffect(() => {
    if (!strike) return
    const t = window.setTimeout(() => setStrike(null), 1100)
    return () => window.clearTimeout(t)
  }, [strike])

  const ult = async () => {
    setBusy(true); setMsg('')
    try {
      const r = await gameApi.ultimate()
      boss.setData(r.boss_view); setState(r.state)
      setStrike({ id: Date.now(), dmg: r.damage ?? 0 })
      toast(r.just_defeated && r.reward
        ? `Boss tumbang! +${fmt(r.reward.gold)} gold, +${fmt(r.reward.career_xp)} career XP`
        : `Serangan Pamungkas: ${fmt(r.damage ?? 0)} damage`)
      void hist.reload()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal menyerang.') }
    finally { setBusy(false) }
  }

  const b = boss.data
  if (boss.error) return <p role="alert" className="font-body font-semibold text-label text-pixel-error">{boss.error}</p>
  if (!b) return <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat arena…</p>
  const pct = Math.round((b.hp / Math.max(1, b.hp_max)) * 100)
  const weak = CATEGORY_META[b.boss.weak]

  return (
    <div className="space-y-6">
      <PixelPanel padding="lg" className="space-y-5" style={{ borderColor: b.boss.color }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-body font-semibold text-label text-pixel-muted">MINGGU {b.week_key} · SISA {b.days_left} HARI</p>
          <p className="font-body font-semibold text-label text-pixel-gold">{b.modifier.name.toUpperCase()}</p>
        </div>
        <div className="grid sm:grid-cols-[auto_1fr] gap-5 items-center">
          {/* Arena stage: boss-colour glow over a night gradient, with a floor line under the sprite. */}
          <div className="relative flex justify-center items-end h-[210px] sm:w-[230px] border-2 border-pixel-border overflow-hidden"
            style={{ background: `radial-gradient(ellipse at 50% 70%, ${b.boss.color}33 0%, transparent 65%), linear-gradient(#0b111c, #141c2b)` }}>
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-8 border-t-2 border-pixel-border bg-[#0b111c]"
              style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 22px, rgba(255,255,255,.04) 22px 24px)' }} />
            <div className={cn('relative mb-5', !b.defeated && !strike && 'motion-safe:animate-pixel-float', strike && 'motion-safe:animate-pixel-shake')}>
              <BossSprite boss={b.boss} anim={b.defeated || strike ? 'hurt' : 'idle'} />
            </div>
            {strike && strike.dmg > 0 && (
              <span key={strike.id} aria-hidden className="absolute left-1/2 top-[22%] -translate-x-1/2 font-press text-xl text-pixel-error motion-safe:animate-pixel-hit"
                style={{ textShadow: '2px 2px 0 #000' }}>-{fmt(strike.dmg)}</span>
            )}
          </div>
          <div className="space-y-3">
            <div>
              <h1 className="font-pixel text-2xl" style={{ color: b.boss.color }}>{b.boss.name}</h1>
              <p className="font-body font-semibold text-label text-pixel-muted">{b.boss.tag.toUpperCase()}</p>
            </div>
            <p className="font-body text-sm text-pixel-text">{b.boss.desc}</p>
            <div>
              <div className="flex justify-between font-body font-semibold text-label mb-1">
                <span className="text-pixel-error">HP</span><span>{fmt(b.hp)} / {fmt(b.hp_max)}</span>
              </div>
              <div className="relative h-4 border-2 border-pixel-border bg-[#0b111c]" role="progressbar" aria-label="HP boss"
                aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${pct}%`, background: b.boss.color }} />
                <div aria-hidden className="absolute inset-0 pointer-events-none"
                  style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 calc(10% - 2px), rgba(11,17,28,.85) calc(10% - 2px) 10%)' }} />
              </div>
            </div>
            <ul className="flex flex-wrap gap-2 font-body font-semibold text-label" aria-label="Ringkasan pertarungan">
              <li className="px-2 py-1 border-2 border-pixel-border text-pixel-muted">{b.hits} SERANGAN</li>
              <li className="px-2 py-1 border-2 border-pixel-border text-pixel-muted">{fmt(b.damage_total)} DAMAGE</li>
              <li className="px-2 py-1 border-2" style={{ borderColor: weak.color, color: weak.color }}>LEMAH {weak.glyph} {weak.label.toUpperCase()}</li>
            </ul>
            <p className="font-body text-sm text-pixel-muted">
              Quest kategori <b style={{ color: weak.color }}>{weak.label}</b> memberi damage ×1,8. {b.boss.hint}
            </p>
          </div>
        </div>

        {b.defeated ? (
          <div className="pixel-panel-accent p-4 text-center" role="status">
            <p className="font-body font-semibold text-label-lg text-pixel-gold">☠ BOSS TUMBANG</p>
            {b.reward && <p className="font-body text-sm mt-1">Hadiah: +{fmt(b.reward.gold)} gold · +{fmt(b.reward.career_xp)} career XP</p>}
            <p className="font-body text-xs text-pixel-muted mt-1">Boss baru datang Senin depan. Quest tambahan tetap menambah progres karaktermu.</p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <PixelButton variant="primary" disabled={busy || !b.ultimate.available} onClick={ult}>
              ⚔ Serangan Pamungkas (~{fmt(b.ultimate.damage)})
            </PixelButton>
            <span className="font-body text-xs text-pixel-muted">
              {b.ultimate.available ? 'Sekali sehari. Tidak memberi XP.' : 'Sudah dipakai hari ini.'} · ATK-mu {b.player_atk}
            </span>
          </div>
        )}
        {msg && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</p>}
      </PixelPanel>

      <PixelPanel padding="md" className="space-y-3">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Serangan terakhir</h2>
        {b.log.length === 0 ? <p className="font-body text-sm text-pixel-muted">Belum ada serangan. Selesaikan quest untuk melukai boss.</p> : (
          <ul className="space-y-1.5">
            {b.log.map((h, i) => (
              <li key={i} className="flex justify-between gap-3 font-body text-sm border-b border-pixel-border pb-1.5">
                <span className="truncate">{h.crit ? '✦ ' : ''}{h.q}</span>
                <span className="font-body font-semibold text-label text-pixel-error whitespace-nowrap">-{fmt(h.d)}</span>
              </li>
            ))}
          </ul>
        )}
      </PixelPanel>

      <PixelPanel padding="md" className="space-y-3">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Riwayat boss</h2>
        {!hist.data || hist.data.items.length <= 1 ? <p className="font-body text-sm text-pixel-muted">Riwayat muncul setelah minggu pertamamu berlalu.</p> : (
          <ul className="space-y-1.5">
            {hist.data.items.filter((h) => h.week_key !== b.week_key).map((h) => (
              <li key={h.week_key} className="flex justify-between gap-3 font-body text-sm">
                <span>{h.week_key} · {h.boss_name}</span>
                <span className={h.defeated ? 'text-pixel-green' : 'text-pixel-muted'}>{h.defeated ? '☠ Tumbang' : `${Math.round((1 - h.hp / h.hp_max) * 100)}% damage`}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="font-body text-xs text-pixel-muted">Level {state.progress.level}: HP boss disesuaikan dengan ritme 14 hari terakhirmu, dan selalu bisa dikalahkan dengan satu quest kecil per hari.</p>
      </PixelPanel>
      <span className="sr-only">{content.bosses.length} boss berotasi tiap minggu</span>
    </div>
  )
}
