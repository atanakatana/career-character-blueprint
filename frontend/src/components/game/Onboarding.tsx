'use client'

import { useId, useMemo, useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelInput } from '@/components/ui/PixelInput'
import { CharacterSprite } from './CharacterSprite'
import { gameApi } from '@/lib/game/api'
import { CATEGORY_META } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Category, GameContent, GameState } from '@/lib/game/types'

const STYLE_LABEL: Record<string, string> = {
  short: 'Pendek', spiky: 'Spiky', long: 'Panjang', pony: 'Ponytail', braid: 'Kepang',
}

/**
 * Look picker in the Mk42 wardrobe style (legacy-base.html renderKarakter: gold selected button,
 * 28→36px swatches with a gold ring). Only reports changes through onChange; saving is the caller's.
 * Shared with Onboarding step 2.
 */
export function AppearancePicker({ content, value, onChange }: {
  content: GameContent
  value: { gender: 'male' | 'female'; hair_style: string; hair_color: string; skin_tone: string }
  onChange: (v: { gender: 'male' | 'female'; hair_style: string; hair_color: string; skin_tone: string }) => void
}) {
  const a = content.appearance
  const uid = useId()
  const styles = a.hair_styles[value.gender]
  const swatch = (color: string, selected: boolean, set: () => void, label: string) => (
    <button key={color} type="button" onClick={set} aria-label={label} aria-pressed={selected}
      className={cn('h-10 w-10 border-2 border-pixel-border motion-safe:transition-transform motion-safe:duration-100 motion-safe:hover:scale-110',
        selected && 'ring-2 ring-pixel-gold ring-offset-2 ring-offset-pixel-panel')}
      style={{ background: color }} />
  )
  const group = 'mb-2 block font-body text-xs font-bold uppercase tracking-[1.4px] text-pixel-gold'
  const chip = (on: boolean) => cn(
    'min-h-10 border-2 px-3.5 py-2 font-body text-[13px] font-bold uppercase tracking-wide',
    on ? 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg shadow-lq-btn-sm'
       : 'border-lq-alt-line bg-lq-alt text-[#EDF1F7] shadow-lq-btn-alt-sm hover:border-lq-line')
  return (
    <div className="space-y-5">
      <div>
        <span className={group} id={`${uid}-gender`}>Tubuh</span>
        <div role="group" aria-labelledby={`${uid}-gender`} className="grid grid-cols-2 gap-2">
          {(['male', 'female'] as const).map((g) => (
            <button key={g} type="button" aria-pressed={value.gender === g} className={cn(chip(value.gender === g), 'min-h-[46px]')}
              onClick={() => onChange({ ...value, gender: g, hair_style: a.hair_styles[g].includes(value.hair_style) ? value.hair_style : a.hair_styles[g][0] })}>
              {g === 'male' ? '♂ Pria' : '♀ Wanita'}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className={group} id={`${uid}-style`}>Model rambut</span>
        <div role="group" aria-labelledby={`${uid}-style`} className="flex flex-wrap gap-2">
          {styles.map((s) => (
            <button key={s} type="button" aria-pressed={value.hair_style === s} className={chip(value.hair_style === s)}
              onClick={() => onChange({ ...value, hair_style: s })}>{STYLE_LABEL[s] ?? s}</button>
          ))}
        </div>
      </div>
      <div>
        <span className={group} id={`${uid}-hair`}>Warna rambut</span>
        <div role="group" aria-labelledby={`${uid}-hair`} className="flex flex-wrap gap-2.5">
          {a.hair_colors.map((c) => swatch(c, value.hair_color === c, () => onChange({ ...value, hair_color: c }), `Warna rambut ${c}`))}
        </div>
      </div>
      <div>
        <span className={group} id={`${uid}-skin`}>Warna kulit</span>
        <div role="group" aria-labelledby={`${uid}-skin`} className="flex flex-wrap gap-2.5">
          {a.skin_tones.map((c) => swatch(c, value.skin_tone === c, () => onChange({ ...value, skin_tone: c }), `Warna kulit ${c}`))}
        </div>
      </div>
    </div>
  )
}

/** First-run character creation: name + goal → look → focus areas. */
export function Onboarding({ state, content, onDone }: { state: GameState; content: GameContent; onDone: (s: GameState) => void }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState(state.character.name ?? '')
  const [job, setJob] = useState(state.character.target_job ?? '')
  const [look, setLook] = useState({
    gender: state.character.gender, hair_style: state.character.hair_style,
    hair_color: state.character.hair_color, skin_tone: state.character.skin_tone,
  })
  const [prefs, setPrefs] = useState<Category[]>(state.character.preferred_categories)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const timezone = useMemo(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return state.timezone } }, [state.timezone])

  const suggestions = [
    ...state.career.careers.map((c) => c.name),
    ...content.jobs.filter((j) => !state.career.careers.some((c) => c.name === j)),
  ].slice(0, 9)

  const next = () => {
    if (step === 0 && (name.trim().length < 1 || job.trim().length < 1)) { setError('Isi nama karakter dan tujuan kariermu.'); return }
    setError(''); setStep(step + 1)
  }

  const finish = async () => {
    setBusy(true); setError('')
    try {
      // The timezone is only sent if it differs and is accepted; a rejection must not block onboarding.
      const base = { character_name: name.trim(), target_job: job.trim(), ...look, preferred_categories: prefs }
      let s: GameState
      try { s = await gameApi.saveCharacter(timezone && timezone !== state.timezone ? { ...base, timezone } : base) }
      catch { s = await gameApi.saveCharacter(base) }
      onDone(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan karakter.')
      setBusy(false)
    }
  }

  const toggle = (c: Category) => setPrefs((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]))

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <PixelPanel padding="lg" className="space-y-5">
        <div className="text-center space-y-1">
          <p className="font-press text-[0.42rem] text-pixel-gold">✦ LIFEQUEST · LANGKAH {step + 1}/3</p>
          <h1 className="font-pixel text-lg text-pixel-text">
            {step === 0 ? 'Siapa petualang ini?' : step === 1 ? 'Rupa sang petualang' : 'Apa yang ingin kamu asah?'}
          </h1>
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <PixelInput label="Nama karakter" value={name} maxLength={40} maxCount={40} onChange={(e) => setName(e.target.value)} />
            <PixelInput label="Tujuan kariermu" value={job} maxLength={150} onChange={(e) => setJob(e.target.value)}
              hint={state.career.linked ? 'Disarankan dari Career Blueprint-mu — pilih salah satu atau tulis sendiri.' : 'Pilih contoh atau tulis sendiri.'} />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Saran tujuan karier">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => setJob(s)} aria-pressed={job === s}
                  className={cn('px-2 py-1.5 border-2 font-body text-xs', job === s ? 'border-pixel-gold text-pixel-gold' : 'border-pixel-border text-pixel-muted')}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid sm:grid-cols-[auto_1fr] gap-5 items-start">
            <div className="flex justify-center pixel-panel-subtle p-3">
              <CharacterSprite look={{ gender: look.gender, hairStyle: look.hair_style, hairColor: look.hair_color, skinTone: look.skin_tone }} size={160} />
            </div>
            <AppearancePicker content={content} value={look} onChange={setLook} />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="font-body text-sm text-pixel-muted">
              Pilih area yang ingin kamu prioritaskan — kategori ini akan selalu muncul di papan quest harian.
              Boleh dikosongkan; kamu bisa mengubahnya kapan saja.
            </p>
            <div className="grid sm:grid-cols-2 gap-2" role="group" aria-label="Kategori favorit">
              {content.categories.map((c) => {
                const meta = CATEGORY_META[c.key]
                const on = prefs.includes(c.key)
                return (
                  <button key={c.key} type="button" aria-pressed={on} onClick={() => toggle(c.key)}
                    className={cn('text-left p-3 border-2', on ? 'border-pixel-gold bg-pixel-panel-hover' : 'border-pixel-border')}>
                    <span className="font-press text-[0.45rem]" style={{ color: meta.color }}>{meta.glyph} {meta.label}</span>
                    <span className="block font-body text-xs text-pixel-muted mt-1">{c.desc}</span>
                  </button>
                )
              })}
            </div>
            <p className="font-body text-xs text-pixel-muted">
              Zona waktu: <b>{timezone}</b> — menentukan kapan &quot;hari baru&quot; dimulai untuk quest dan streak.
            </p>
            <ul className="font-body text-xs text-pixel-muted space-y-1 list-disc pl-5">
              <li>Tiap quest selesai dengan <b>bukti tertulis</b> — itu yang membuatnya berarti.</li>
              <li>Melewatkan hari tidak menghukummu: ada hari istirahat dan Tameng Streak.</li>
            </ul>
          </div>
        )}

        {error && <p role="alert" className="font-press text-[0.4rem] text-pixel-error">{error}</p>}

        <div className="flex justify-between gap-3">
          <PixelButton variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>Kembali</PixelButton>
          {step < 2
            ? <PixelButton variant="primary" onClick={next}>Lanjut</PixelButton>
            : <PixelButton variant="primary" disabled={busy} onClick={finish}>{busy ? 'Menyimpan…' : 'Mulai Petualangan'}</PixelButton>}
        </div>
      </PixelPanel>
    </div>
  )
}
