'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { AppearancePicker } from './AppearancePicker'
import { CharacterSprite } from './CharacterSprite'
import { GameButton, GameInput, GamePanel, Kicker } from './ui'
import { gameApi } from '@/lib/game/api'
import { CATEGORY_META } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Category, GameContent, GameState } from '@/lib/game/types'

const STEPS = [
  { label: 'Identitas', title: 'Siapa petualang ini?', sub: 'Beri nama karaktermu dan tentukan arah kariermu.' },
  { label: 'Rupa', title: 'Rupa sang petualang', sub: 'Atur rupanya. Semua ini bisa diubah lagi kapan saja di halaman Karakter.' },
  { label: 'Fokus', title: 'Apa yang ingin kamu asah?', sub: 'Pilih area yang ingin kamu prioritaskan. Kategori ini akan selalu muncul di papan quest harian.' },
]

/**
 * First-run character creation: name + goal → look → focus areas (Ata's 3 steps and rules, unchanged).
 * reskin-v2 mix: Mk42 rCreate layout (kicker + big title, avatar stage beside the form, reluma-world.js/.css)
 * with Ata's sprint17 parts kept: the segmented step bar and its labels, the preview that stays in view
 * (sticky from md) and grows on the Rupa step on phones, and his empty-state copy. No Brand header here:
 * Ata's AppTopBar above already carries the logo. Mk42's "Lanjutkan progres" import box is left out:
 * progress lives in the account.
 */
export function Onboarding({ state, content, onDone }: { state: GameState; content: GameContent; onDone: (s: GameState) => void }) {
  const reduced = usePrefersReducedMotion()
  const titleRef = useRef<HTMLHeadingElement>(null)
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

  // The step's buttons are swapped out on every step change; move focus to the new title so keyboard and
  // screen-reader users land on the new step instead of on <body>. Compared with the last step (not a
  // "first render" flag) so React's dev double-run of effects does not focus the title on page load.
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    titleRef.current?.focus()
  }, [step])

  const S = STEPS[step]
  return (
    <div className="lq-app">
      <div className="mx-auto max-w-[1100px] px-4 pb-12 pt-6 sm:px-6 sm:pt-8">
        {/* Step bar (Ata sprint17): one segment per step, filled up to the current one */}
        <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Langkah pembuatan karakter">
          {STEPS.map((x, i) => (
            <li key={x.label} aria-current={i === step ? 'step' : undefined} className="space-y-1.5">
              <span aria-hidden="true"
                className={cn('block h-2 border-2', i < step ? 'border-[#2F7A4F] bg-pixel-green' : i === step ? 'border-pixel-gold-dark bg-pixel-gold' : 'border-[#3D506B] bg-lq-inner')} />
              <span className={cn('block font-body text-xs font-bold uppercase tracking-[1.4px]',
                i === step ? 'text-pixel-gold' : i < step ? 'text-pixel-green' : 'text-lq-label')}>
                {i + 1}. {x.label}{i < step ? ' ✓' : ''}
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-6">
          <Kicker>Awal perjalanan · Langkah {step + 1}/3</Kicker>
          <h1 ref={titleRef} tabIndex={-1} className="my-2 font-pixel text-[27px] font-semibold leading-tight text-white focus:outline-none focus-visible:outline-none sm:text-[40px]">{S.title}</h1>
          <p className="max-w-[62ch] font-body text-[15px] leading-relaxed text-lq-body">{S.sub}</p>
        </div>

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-6">
          {/* Avatar stage (Mk42 .r-avatar-stage), visible on every step and kept in view while the form scrolls (Ata).
              Compact row on phones so the form stays close; larger on the Rupa step, where the look is what changes. */}
          <aside aria-label="Pratinjau karakter"
            className="flex items-center gap-4 border-2 border-[#3E5269] bg-[radial-gradient(ellipse_at_50%_60%,#31505f,#151d2b_65%)] p-4 md:sticky md:top-20 md:min-h-[430px] md:flex-col md:justify-center md:gap-3 md:p-6">
            <div className={cn('flex-none [filter:drop-shadow(0_12px_14px_#07131e)]', !reduced && 'animate-pixel-float')}>
              <CharacterSprite look={{ gender: look.gender, hairStyle: look.hair_style, hairColor: look.hair_color, skinTone: look.skin_tone }}
                size={208} className={cn(step === 1 ? '!h-[144px] !w-[144px]' : '!h-[104px] !w-[104px]', 'md:!h-[208px] md:!w-[208px]')}
                label={`Pratinjau ${name.trim() || 'karakter'}`} />
            </div>
            <div className="min-w-0 md:text-center">
              <p className="break-words font-pixel text-[22px] font-semibold leading-tight text-white md:text-[26px]">{name.trim() || 'Petualang tanpa nama'}</p>
              <p className="mt-1 break-words font-body text-[13px] text-[#ABBED3]">{job.trim() ? `Tujuan: ${job.trim()}` : 'Tujuan karier belum diisi'}</p>
            </div>
          </aside>

          <GamePanel as="section" padding="lg" aria-labelledby="ob-step-title" className="space-y-5">
            <h2 id="ob-step-title" className="sr-only">Langkah {step + 1}: {S.label}</h2>
            {step === 0 && (
              <div className="space-y-4">
                <GameInput label="Nama karakter" value={name} maxLength={40} maxCount={40} onChange={(e) => setName(e.target.value)} placeholder="Nama panggilanmu" autoComplete="nickname" />
                <GameInput label="Tujuan kariermu" value={job} maxLength={150} onChange={(e) => setJob(e.target.value)}
                  hint={state.career.linked ? 'Disarankan dari Career Blueprint-mu. Pilih salah satu atau tulis sendiri.' : 'Pilih contoh atau tulis sendiri.'} />
                <div className="flex flex-wrap gap-2" role="group" aria-label="Saran tujuan karier">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => setJob(s)} aria-pressed={job === s}
                      className={cn('min-h-11 min-[1000px]:min-h-10 border-2 px-3 py-1.5 text-left font-body text-[13px] font-semibold',
                        job === s ? 'border-pixel-gold bg-[#2A2414] text-pixel-gold' : 'border-pixel-border bg-lq-inner text-lq-meta hover:border-lq-line')}>{s}</button>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && <AppearancePicker content={content} value={look} onChange={setLook} />}

            {step === 2 && (
              <div className="space-y-4">
                <p className="font-body text-sm leading-relaxed text-lq-body">Boleh dikosongkan; kamu bisa mengubahnya kapan saja.</p>
                <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Kategori favorit">
                  {content.categories.map((c) => {
                    const meta = CATEGORY_META[c.key]
                    const on = prefs.includes(c.key)
                    return (
                      <button key={c.key} type="button" aria-pressed={on} onClick={() => toggle(c.key)}
                        className={cn('border-2 p-3 text-left', on ? 'bg-lq-alt' : 'border-pixel-border bg-lq-inner hover:border-lq-line')}
                        style={on ? { borderColor: meta.color } : undefined}>
                        <span className="flex items-center justify-between gap-2 font-body text-sm font-bold" style={{ color: meta.color }}>
                          <span>{meta.glyph} {meta.label}</span>
                          <span aria-hidden="true" className={cn('grid h-5 w-5 place-items-center border-2 text-xs leading-none', on ? 'text-pixel-bg' : 'border-pixel-border')}
                            style={on ? { background: meta.color, borderColor: meta.color } : undefined}>{on ? '✓' : ''}</span>
                        </span>
                        <span className="mt-1 block font-body text-xs leading-relaxed text-lq-body">{c.desc}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="border-l-4 border-pixel-blue bg-lq-inner px-3 py-2 font-body text-[13px] leading-relaxed text-lq-body">
                  Zona waktu: <b className="text-white">{timezone}</b>. Ini menentukan kapan &quot;hari baru&quot; dimulai untuk quest dan streak.
                </p>
                <ul className="list-disc space-y-1 pl-5 font-body text-[13px] leading-relaxed text-lq-body">
                  <li>Tiap quest selesai dengan <b className="text-white">bukti tertulis</b>. Itu yang membuatnya berarti.</li>
                  <li>Melewatkan hari tidak menghukummu: ada hari istirahat dan Tameng Streak.</li>
                </ul>
              </div>
            )}

            {error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{error}</p>}

            <div className="flex justify-between gap-3 border-t-2 border-dashed border-[#3D506B] pt-5">
              <GameButton variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>Kembali</GameButton>
              {step < 2
                ? <GameButton onClick={next}>Lanjut</GameButton>
                : <GameButton disabled={busy} onClick={finish}>{busy ? 'Menyimpan…' : 'Mulai Petualangan'}</GameButton>}
            </div>
          </GamePanel>
        </div>
        <p className="mt-5 font-body text-xs text-lq-label">Progresmu tersimpan di akunmu.</p>
      </div>
    </div>
  )
}
