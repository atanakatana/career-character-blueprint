'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { CharacterSprite } from './CharacterSprite'
import { WithCompanion } from './WithCompanion'
import { AppearancePicker } from './AppearancePicker'
import { Modal } from './Modal'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { CATEGORY_META, fmt } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Category, GameState } from '@/lib/game/types'
import { GameButton, GameInput, GameMeter, GamePanel, SectionTitle } from './ui'

type Look = { gender: 'male' | 'female'; hair_style: string; hair_color: string; skin_tone: string }

const lookOfState = (c: GameState['character']): Look =>
  ({ gender: c.gender, hair_style: c.hair_style, hair_color: c.hair_color, skin_tone: c.skin_tone })

const dashed = 'border-t-2 border-dashed border-[#3D506B]'

function StatRow({ k, v, color }: { k: string; v: React.ReactNode; color: string }) {
  return (
    <div className="flex items-baseline justify-between py-1">
      <dt className="font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">{k}</dt>
      {/* Numbers in Inter: Pixelify Sans draws 5≈S, 8≈B, 0≈D (INTEGRATION_PLAN_V2 §7). */}
      <dd className="font-body text-[15px] font-bold tabular-nums" style={{ color }}>{v}</dd>
    </div>
  )
}

/**
 * Character card + wardrobe (Mk42 renderKarakter, .mk-grid). The look is edited as a live preview and
 * only saved on "Simpan" (hybrid decided with Alex: Mk42 auto-saves to localStorage, here every save is
 * a server call). Name / goal / focus areas live behind "Ubah profil". Same PUT /character as before.
 */
export function CharacterProfile() {
  const { state, content, setState, toast } = useGame()
  const reduced = usePrefersReducedMotion()
  const c = state.character
  const saved = lookOfState(c)
  const [look, setLook] = useState<Look>(saved)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const closeProfile = useCallback(() => setProfileOpen(false), [])

  // A fresh server look (after saving here or anywhere else) becomes the new starting point.
  useEffect(() => { setLook(lookOfState(c)) }, [c.gender, c.hair_style, c.hair_color, c.skin_tone]) // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = look.gender !== saved.gender || look.hair_style !== saved.hair_style
    || look.hair_color !== saved.hair_color || look.skin_tone !== saved.skin_tone

  const pick = (l: Look) => { setLook(l); setErr('') }
  const saveLook = async () => {
    setBusy(true); setErr('')
    try { setState(await gameApi.saveCharacter({ ...look })); toast('Penampilan disimpan') }
    catch (e) { setErr(e instanceof Error ? e.message : 'Gagal menyimpan.') }
    finally { setBusy(false) }
  }

  const spriteLook = { gender: look.gender, hairStyle: look.hair_style, hairColor: look.hair_color, skinTone: look.skin_tone, equipped: state.equipped }
  const p = state.progress
  const s = state.stats
  const nextRank = p.rank.next_rank

  return (
    <div className="grid items-start gap-5 md:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)]">
      {/* Character card (Mk42 .rx-wardrobe: blue radial glow behind the sprite) */}
      <GamePanel as="section" padding="lg" aria-labelledby="ch-name"
        className="flex flex-col items-center bg-[radial-gradient(ellipse_at_50%_32%,#294465,#151d2c_62%)]">
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold">◆ Karakter</span>
          {dirty
            ? <span className="border border-pixel-gold px-2 py-0.5 font-body text-xs font-bold uppercase tracking-wide text-pixel-gold">Pratinjau</span>
            : <span className="border border-lq-line bg-lq-alt px-2 py-0.5 font-body text-xs font-bold uppercase tracking-wide text-lq-meta">LV {p.level}</span>}
        </div>
        <div className={cn(dashed, 'mt-3 w-full')} />
        <div className={cn('my-5 [filter:drop-shadow(0_0_18px_#4da6ff44)]', !reduced && 'animate-pixel-float')}>
          <WithCompanion pet={spriteLook.equipped?.pet}>
            <CharacterSprite look={spriteLook} size={170} label={`Karakter ${c.name ?? ''}${dirty ? ' (pratinjau, belum disimpan)' : ''}`} />
          </WithCompanion>
        </div>
        <div className={cn(dashed, 'w-full')} />
        <h2 id="ch-name" className="mt-4 break-words text-center font-pixel text-[26px] font-semibold leading-tight text-white">{c.name}</h2>
        <p className="mt-1 text-center font-body text-sm font-bold text-pixel-gold">LV {p.level} · {p.rank.rank}</p>
        <p className="mt-0.5 text-center font-body text-[13px] text-lq-body">Tujuan: {c.target_job}</p>

        <dl className="mt-4 w-full">
          <StatRow k="ATK" v={s.atk} color="#FF8B8B" />
          <StatRow k="Guard" v={s.guard} color="#4DA6FF" />
          <StatRow k="Crit" v={`${Math.round(s.crit_chance * 100)}%`} color="#F5C542" />
          <StatRow k="Tameng" v={`${state.streak.shields}/${state.streak.shield_cap}`} color="#5CE27A" />
        </dl>
        <GameMeter className="mt-3 w-full" label="Career XP" tone="blue" ariaLabel="Progres pangkat karier"
          valueText={nextRank ? `${fmt(p.career_xp)} → ${nextRank} (${fmt(p.rank.next_min!)})` : `${fmt(p.career_xp)} · pangkat tertinggi`}
          value={nextRank ? p.career_xp - p.rank.min : 1} max={nextRank ? p.rank.next_min! - p.rank.min : 1} />
        <p className="mt-3 w-full font-body text-xs leading-relaxed text-lq-label">
          Bonus aktif: XP ×{s.xp_mult} · Gold ×{s.gold_mult} · Damage boss ×{s.boss_dmg_mult}
        </p>
        <div className={cn(dashed, 'mt-4 w-full')} />
        <GameButton size="sm" variant="ghost" className="mt-4 w-full" onClick={() => setProfileOpen(true)} aria-haspopup="dialog">
          ✎ Ubah profil
        </GameButton>
      </GamePanel>

      {/* Wardrobe: live preview, explicit save */}
      <GamePanel as="section" padding="lg" aria-labelledby="ch-look-title" className="space-y-5">
        <div className="flex items-center gap-3">
          {/* Phones: the big sprite is above, out of view while picking — show a small preview here. */}
          <div className="flex-none border-2 border-pixel-border bg-lq-inner p-1 md:hidden">
            <CharacterSprite look={spriteLook} size={56} label="Pratinjau penampilan" />
          </div>
          <div className="min-w-0 flex-1"><SectionTitle id="ch-look-title">✦ Ubah penampilan</SectionTitle></div>
        </div>
        <AppearancePicker content={content} value={look} onChange={pick} />

        {dirty ? (
          <div className="flex flex-wrap items-center gap-3 border-2 border-pixel-gold bg-[#2A2414] px-3.5 py-3">
            <p className="w-full font-body text-sm font-semibold text-[#F3E3B5] sm:w-auto sm:min-w-0 sm:flex-1">Perubahan belum disimpan.</p>
            <div className="ml-auto flex gap-2">
              <GameButton size="sm" variant="ghost" disabled={busy} onClick={() => pick(saved)}>Batal</GameButton>
              <GameButton size="sm" disabled={busy} onClick={saveLook}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</GameButton>
            </div>
          </div>
        ) : (
          <p className="font-body text-[13px] leading-relaxed text-lq-label">
            Klik pilihan untuk melihat pratinjau di karakter. Perubahan baru tersimpan setelah kamu menekan Simpan.
          </p>
        )}
        {err && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{err}</p>}
      </GamePanel>

      {profileOpen && <ProfileEditor onClose={closeProfile} />}
    </div>
  )
}

/** Name, career goal and focus areas: rarely changed, so behind a button (Ata's flow), now in a modal. */
function ProfileEditor({ onClose }: { onClose: () => void }) {
  const { state, setState, toast } = useGame()
  const c = state.character
  const [name, setName] = useState(c.name ?? '')
  const [job, setJob] = useState(c.target_job ?? '')
  const [prefs, setPrefs] = useState<Category[]>(c.preferred_categories)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const save = async () => {
    setBusy(true); setErr('')
    try {
      setState(await gameApi.saveCharacter({ character_name: name.trim(), target_job: job.trim(), preferred_categories: prefs }))
      toast('Profil disimpan')
      onClose()
    } catch (e) { setErr(e instanceof Error ? e.message : 'Gagal menyimpan.'); setBusy(false) }
  }

  return (
    <Modal title="Ubah profil" onClose={onClose}>
      <div className="space-y-5">
        <div>
          <span className="block font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold">Karakter</span>
          <h2 className="mt-1 font-pixel text-[26px] font-semibold leading-tight text-white">Ubah profil</h2>
        </div>
        <GameInput label="Nama karakter" value={name} maxLength={40} maxCount={40} onChange={(e) => setName(e.target.value)} />
        <GameInput label="Tujuan karier" value={job} maxLength={150} onChange={(e) => setJob(e.target.value)} />
        <div>
          <span id="pe-prefs" className="block font-body text-[13px] font-semibold text-lq-meta">Kategori favorit</span>
          <p className="mt-0.5 font-body text-xs text-lq-label">Selalu muncul di papan quest harian. Boleh dikosongkan.</p>
          <div role="group" aria-labelledby="pe-prefs" className="mt-2 flex flex-wrap gap-2">
            {(Object.keys(CATEGORY_META) as Category[]).map((k) => {
              const on = prefs.includes(k)
              const m = CATEGORY_META[k]
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => setPrefs((x) => (on ? x.filter((y) => y !== k) : [...x, k]))}
                  className={cn('min-h-11 min-[1000px]:min-h-10 border-2 px-3 py-1.5 font-body text-[13px] font-bold',
                    on ? 'bg-lq-alt' : 'border-pixel-border text-lq-label hover:border-lq-line')}
                  style={on ? { borderColor: m.color, color: m.color } : undefined}>
                  {m.glyph} {m.label}
                </button>
              )
            })}
          </div>
        </div>
        {err && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{err}</p>}
        <div className="flex justify-end gap-2">
          <GameButton variant="ghost" disabled={busy} onClick={onClose}>Batal</GameButton>
          <GameButton disabled={busy || !name.trim() || !job.trim()} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan'}</GameButton>
        </div>
      </div>
    </Modal>
  )
}

/** Mk42 attrCards, with Ata's 7 attributes and their effects from the server. */
export function CharacterAttributes() {
  const { state } = useGame()
  return (
    <GamePanel as="section" padding="lg" aria-labelledby="ch-attr-title" className="space-y-4">
      <SectionTitle id="ch-attr-title">❖ Atribut</SectionTitle>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {state.attributes.map((a) => {
          const m = CATEGORY_META[a.key]
          return (
            <li key={a.key} className="border-2 border-pixel-border bg-lq-inner p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-body text-[13px] font-bold" style={{ color: m.color }}>{m.glyph} {a.label}</span>
                <span className="font-body text-sm font-bold tabular-nums text-white">{a.value}<span className="text-lq-label">/{a.cap}</span></span>
              </div>
              <div className="mt-2 h-2 border border-lq-line bg-lq-track" role="progressbar" aria-label={`Atribut ${a.label}`}
                aria-valuenow={a.value} aria-valuemin={0} aria-valuemax={a.cap}>
                <div className="h-full" style={{ width: `${Math.min(100, (a.value / Math.max(1, a.cap)) * 100)}%`, background: m.color }} />
              </div>
              {a.desc && <p className="mt-2 font-body text-xs leading-relaxed text-lq-body">{a.desc}</p>}
              <p className="mt-1 font-body text-xs font-semibold leading-relaxed" style={{ color: m.color }}>▸ {a.effect}</p>
            </li>
          )
        })}
      </ul>
      <p className="font-body text-xs text-lq-label">Naik +1 setiap quest kategori terkait diselesaikan, plus bonus dari skill tree. Maksimum 100.</p>
    </GamePanel>
  )
}

export function CareerBlueprintPanel() {
  const { state } = useGame()
  const k = state.career
  return (
    <GamePanel as="section" padding="lg" aria-labelledby="ch-bp-title" className="space-y-3">
      <SectionTitle id="ch-bp-title">◆ Career Blueprint</SectionTitle>
      {k.linked ? (
        <>
          <p className="font-pixel text-[22px] font-semibold leading-tight text-white">{k.character_title}</p>
          <div className="flex flex-wrap gap-2">
            <span className="border-2 border-pixel-blue px-2 py-0.5 font-body text-xs font-bold text-pixel-blue">MBTI {k.mbti_type}</span>
            <span className="border-2 border-[#B98CFF] px-2 py-0.5 font-body text-xs font-bold text-[#B98CFF]">Human Design {k.hd_type}</span>
          </div>
          <p className="font-body text-sm leading-relaxed text-lq-body">
            Jalur yang direkomendasikan Blueprint-mu: <b className="text-white">{k.careers.map((x) => x.name).join(', ')}</b>.
            Quest bertanda &quot;DARI BLUEPRINT&quot; dan rekomendasi skill diambil dari hasil ini.
          </p>
        </>
      ) : (
        <>
          {/* Holds for "never filled it in" and "submitted, report still being written" (T-06): the server only says linked or not. */}
          <p className="font-body text-sm leading-relaxed text-lq-body">
            Belum ada Blueprint yang tertaut ke email akunmu. Game tetap berjalan penuh; begitu Blueprint selesai, quest dan skill akan ikut dipersonalisasi.
          </p>
          <Link href="/create" className="mt-2 inline-flex min-h-11 items-center font-body text-xs font-bold uppercase tracking-[1.2px] text-pixel-gold hover:text-white min-[1000px]:min-h-10">
            Belum mengisi? Buat Career Blueprint →
          </Link>
        </>
      )}
    </GamePanel>
  )
}
