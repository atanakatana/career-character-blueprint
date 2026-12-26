import { cn } from '@/lib/utils'

const TONE = {
  blue: { text: 'text-pixel-blue', fill: 'bg-pixel-blue' },
  gold: { text: 'text-pixel-gold', fill: 'bg-pixel-gold' },
  green: { text: 'text-pixel-green', fill: 'bg-pixel-green' },
  red: { text: 'text-[#FF8B8B]', fill: 'bg-pixel-error' },
} as const

interface GameMeterProps {
  label: string
  /** Text on the right of the label row, e.g. "120 / 300". */
  valueText: string
  value: number
  max: number
  tone?: keyof typeof TONE
  /** Accessible name; defaults to `label`. */
  ariaLabel?: string
  className?: string
}

/**
 * Thin labelled bar (reluma-mk40.css .r40-meter). Display only: the numbers come from the
 * server state; this just turns value/max into a width.
 */
export function GameMeter({ label, valueText, value, max, tone = 'blue', ariaLabel, className }: GameMeterProps) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)))
  const t = TONE[tone]
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex justify-between gap-1.5 font-body text-xs text-lq-meta">
        <span className={cn('font-bold', t.text)}>{label}</span>
        <b className="truncate font-bold">{valueText}</b>
      </div>
      <div
        role="progressbar" aria-label={ariaLabel ?? label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
        className="mt-1 h-2 border border-lq-line bg-lq-track"
      >
        <div className={cn('h-full motion-safe:transition-[width] motion-safe:duration-500', t.fill)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
