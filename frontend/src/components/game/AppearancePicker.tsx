'use client'

import { useId } from 'react'
import { cn } from '@/lib/utils'
import type { GameContent } from '@/lib/game/types'

const STYLE_LABEL: Record<string, string> = {
  short: 'Pendek', spiky: 'Spiky', long: 'Panjang', pony: 'Ponytail', braid: 'Kepang',
}

/**
 * Look picker in the Mk42 wardrobe style (legacy-base.html renderKarakter: gold selected button,
 * 28→36px swatches with a gold ring). Only reports changes through onChange; saving is the caller's.
 * Shared by the Karakter page and Onboarding step 2 (own file since reskin-v2, so either screen can be
 * reverted on its own).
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
    'min-h-11 min-[1000px]:min-h-10 border-2 px-3.5 py-2 font-body text-[13px] font-bold uppercase tracking-wide',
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
