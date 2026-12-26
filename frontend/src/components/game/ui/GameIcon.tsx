import { cn } from '@/lib/utils'

/**
 * 16px line icons from the LifeQuest Mk42 prototype (_design-ref: reluma-mk38.js r38Icon,
 * reluma-mk40.js R40_ICONS). Path data is copied verbatim; `flame`, `shield` and `close`
 * are additions drawn in the same 16px, 1.5px-stroke style.
 */
const PATHS = {
  // reluma-mk38.js
  camp: 'M2 13h12M3 11l5-8 5 8H3ZM8 7v4',
  quest: 'M4 2h8v12H4V2ZM6 5h4M6 8h4M6 11h2',
  boss: 'M3 2l9 9M2 4l2-2M9 12l3-3M11 11l3 3M13 2L4 11M12 2h2v2M4 9l3 3M2 14l3-3',
  journal: 'M8 4C6 2 3 2 1 3v10c3-1 5-1 7 1V4ZM8 4c2-2 5-2 7-1v10c-3-1-5-1-7 1',
  coin: 'M4 2h8l2 2v8l-2 2H4l-2-2V4l2-2ZM8 4v8M10 5H6v3h4v3H6',
  calendar: 'M2 4h12v10H2V4ZM5 1v5M11 1v5M2 8h12M5 10v2M8 10v2M11 10v2',
  star: 'M8 1v4M8 11v4M1 8h4M11 8h4M6 6h4v4H6Z',
  arrow: 'M3 8h10M9 4l4 4-4 4',
  leaf: 'M3 13l8-8M4 11C1 5 6 2 14 2c0 8-4 12-10 9',
  people: 'M4 2h4v4H4ZM2 8h8v5H2ZM11 4h2v3h-2M12 9h2v4h-2',
  menu: 'M2 4h12M2 8h12M2 12h12',
  clock: 'M4 2h8l2 2v8l-2 2H4l-2-2V4l2-2ZM8 4v4h3',
  // reluma-mk40.js
  reading: 'M2 3h5l1 1 1-1h5v10H9l-1 1-1-1H2V3ZM8 4v10',
  briefcase: 'M2 5h12v8H2V5ZM6 5V3h4v2M2 9h12',
  archive: 'M2 3h12v3H2V3ZM3 6h10v7H3V6ZM6 9h4',
  chart: 'M2 14h12M4 12V8M8 12V4M12 12V6',
  map: 'M1 3l4-2 6 2 4-2v12l-4 2-6-2-4 2V3ZM5 1v12M11 3v12',
  user: 'M5 2h6v5H5V2ZM2 14c0-3 3-5 6-5s6 2 6 5',
  tree: 'M8 1L3 7h3l-3 4h4v4h2v-4h4l-3-4h3L8 1Z',
  trophy: 'M4 2h8v4a4 4 0 0 1-8 0V2ZM4 4H1v1a3 3 0 0 0 3 3M12 4h3v1a3 3 0 0 1-3 3M8 10v3M5 14h6',
  crown: 'M2 12l1-8 3 3 2-4 2 4 3-3 1 8H2ZM2 14h12',
  gear: 'M7 1h2v2l2 1 1-1 2 2-1 1 1 2h2v2h-2l-1 2 1 1-2 2-1-1-2 1v2H7v-2l-2-1-1 1-2-2 1-1-1-2H1V7h2l1-2-1-1 2-2 1 1 2-1V1ZM6 6h4v4H6V6Z',
  grid: 'M2 2h5v5H2V2ZM9 2h5v5H9V2ZM2 9h5v5H2V9ZM9 9h5v5H9V9Z',
  lock: 'M4 7h8v7H4V7ZM5 7V5a3 3 0 0 1 6 0v2M8 10v2',
  help: 'M5 5a3 3 0 1 1 4 3c-1 .5-1 1-1 2M8 13v1',
  bolt: 'M9 1L3 9h4l-1 6 6-8H8l1-6Z',
  spark: 'M8 1v4M8 11v4M1 8h4M11 8h4M4 4l2 2M10 10l2 2M12 4l-2 2M6 10l-2 2',
  // additions, same style
  flame: 'M8 1c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-4 0-7Z',
  shield: 'M8 1l6 2v5c0 3-3 6-6 7-3-1-6-4-6-7V3l6-2Z',
  close: 'M3 3l10 10M13 3L3 13',
} as const

export type GameIconName = keyof typeof PATHS

export function GameIcon({ name, size = 16, className }: { name: GameIconName; size?: number; className?: string }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinejoin="miter" aria-hidden="true" focusable="false" className={cn('flex-none', className)}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
