'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelInput } from '@/components/ui/PixelInput'
import { CharacterSprite } from './CharacterSprite'
import { AppearancePicker } from './Onboarding'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { CATEGORY_META, fmt } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Category } from '@/lib/game/types'

export function CharacterProfile() {
  const { state, content, setState } = useGame()
  const c = state.character
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(c.name ?? '')
  const [job, setJob] = useState(c.target_job ?? '')
  const [look, setLook] = useState({ gender: c.gender, hair_style: c.hair_style, hair_color: c.hair_color, skin_tone: c.skin_tone })
  const [prefs, setPrefs] = useState<Category[]>(c.preferred_categories)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const lookOf = (l: typeof look) => ({ gender: l.gender, hairStyle: l.hair_style, hairColor: l.hair_color, skinTone: l.skin_tone, equipped: state.equipped })

  const save = async () => {
    setBusy(true); setErr('')
    try {
      setState(await gameApi.saveCharacter({ character_name: name.trim(), target_job: job.trim(), ...look, preferred_categories: prefs }))
      setEdit(false)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Gagal menyimpan.') }
    finally { setBusy(false) }
  }

  const p = state.progress
  const s = state.stats
  const nextRank = p.rank.next_rank
  const rankPct = p.rank.next_min ? Math.round(((p.career_xp - p.rank.min) / (p.rank.next_min - p.rank.min)) * 100) : 100

  return (
    <div className="space-y-5">
      <PixelPanel padding="lg" className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center gap-3">
          <div className="pixel-panel-subtle p-3"><CharacterSprite look={lookOf(edit ? look : { gender: c.gender, hair_style: c.hair_style, hair_color: c.hair_color, skin_tone: c.skin_tone })} size={192} label={`Karakter ${c.name ?? ''}`} /></div>
          <PixelButton size="sm" variant="secondary" onClick={() => setEdit(!edit)} aria-expanded={edit}>{edit ? 'Tutup editor' : 'Ubah karakter'}</PixelButton>
        </div>

        <div className="space-y-4 min-w-0">
          {!edit ? (
            <>
              <div>
                <p className="font-body font-semibold text-label text-pixel-gold">LV {p.level} · {p.rank.rank.toUpperCase()}</p>
                <h1 className="font-pixel text-xl text-pixel-text">{c.name}</h1>
                <p className="font-body text-sm text-pixel-muted">Tujuan: {c.target_job}</p>
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[['ATK', s.atk], ['GUARD', s.guard], ['CRIT', `${Math.round(s.crit_chance * 100)}%`], ['TAMENG', `${state.streak.shields}/${state.streak.shield_cap}`]].map(([k, v]) => (
                  <div key={k as string} className="pixel-panel-subtle p-2 text-center">
                    <dt className="font-body font-semibold text-label text-pixel-muted">{k}</dt>
                    <dd className="font-body font-semibold text-label-lg text-pixel-text mt-1">{v}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <div className="flex justify-between font-body font-semibold text-label text-pixel-muted mb-1">
                  <span>CAREER XP {fmt(p.career_xp)}</span><span>{nextRank ? `→ ${nextRank} (${fmt(p.rank.next_min!)})` : 'PANGKAT TERTINGGI'}</span>
                </div>
                <div className="h-2.5 border-2 border-pixel-border bg-pixel-panel" role="progressbar" aria-label="Progres pangkat karier" aria-valuenow={rankPct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-pixel-blue" style={{ width: `${rankPct}%` }} />
                </div>
              </div>
              <p className="font-body text-xs text-pixel-muted">Bonus aktif: XP ×{s.xp_mult} · Gold ×{s.gold_mult} · Damage boss ×{s.boss_dmg_mult}</p>
            </>
          ) : (
            <div className="space-y-4">
              <PixelInput label="Nama karakter" value={name} maxLength={40} maxCount={40} onChange={(e) => setName(e.target.value)} />
              <PixelInput label="Tujuan karier" value={job} maxLength={150} onChange={(e) => setJob(e.target.value)} />
              <AppearancePicker content={content} value={look} onChange={setLook} />
              <div role="group" aria-label="Kategori favorit" className="flex flex-wrap gap-2">
                {(Object.keys(CATEGORY_META) as Category[]).map((k) => {
                  const on = prefs.includes(k)
                  return <button key={k} type="button" aria-pressed={on} onClick={() => setPrefs((x) => (on ? x.filter((y) => y !== k) : [...x, k]))}
                    className={cn('px-2 py-1.5 border-2 font-body font-semibold text-label', on ? 'border-pixel-gold text-pixel-gold' : 'border-pixel-border text-pixel-muted')}>{CATEGORY_META[k].label}</button>
                })}
              </div>
              {err && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{err}</p>}
              <PixelButton variant="primary" size="sm" disabled={busy || !name.trim() || !job.trim()} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan'}</PixelButton>
            </div>
          )}
        </div>
      </PixelPanel>

      <PixelPanel padding="md" className="space-y-3">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Atribut</h2>
        <p className="font-body text-xs text-pixel-muted">Naik +1 setiap quest kategori terkait diselesaikan, plus bonus dari skill tree. Maksimum 100.</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {state.attributes.map((a) => {
            const m = CATEGORY_META[a.key]
            return (
              <li key={a.key} className="space-y-1">
                <div className="flex justify-between font-body font-semibold text-label"><span style={{ color: m.color }}>{m.glyph} {a.label}</span><span>{a.value}/{a.cap}</span></div>
                <div className="h-2.5 border-2 border-pixel-border bg-pixel-panel" role="progressbar" aria-label={`Atribut ${a.label}`} aria-valuenow={a.value} aria-valuemin={0} aria-valuemax={a.cap}>
                  <div className="h-full" style={{ width: `${a.value}%`, background: m.color }} />
                </div>
                <p className="font-body text-xs text-pixel-muted">{a.effect}</p>
              </li>
            )
          })}
        </ul>
      </PixelPanel>

      <PixelPanel padding="md" className="space-y-2">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Career Blueprint</h2>
        {state.career.linked ? (
          <>
            <p className="font-body text-sm text-pixel-text">
              <b>{state.career.character_title}</b> · MBTI {state.career.mbti_type} · Human Design {state.career.hd_type}
            </p>
            <p className="font-body text-sm text-pixel-muted">Jalur yang direkomendasikan Blueprint-mu: {state.career.careers.map((x) => x.name).join(', ')}. Quest bertanda &quot;DARI BLUEPRINT&quot; dan rekomendasi skill diambil dari hasil ini.</p>
          </>
        ) : (
          <p className="font-body text-sm text-pixel-muted">Belum ada Blueprint yang tertaut ke email akunmu. Game tetap berjalan penuh; begitu Blueprint selesai, quest dan skill akan ikut dipersonalisasi.</p>
        )}
      </PixelPanel>
    </div>
  )
}
