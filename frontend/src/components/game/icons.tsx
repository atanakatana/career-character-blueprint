import type { SVGProps } from 'react'

/**
 * Small inline icon set for the tracker chrome (nav, stat tiles). 24px grid, square caps and
 * joins so strokes read as "pixel" next to the Press Start 2P labels. Decorative by default:
 * give the surrounding control an accessible name instead.
 */
export type IconName =
  | 'today' | 'boss' | 'hero' | 'skills' | 'shop' | 'journal' | 'calendar' | 'stats' | 'jobs'
  | 'more' | 'coin' | 'flame' | 'shield' | 'spark' | 'moon' | 'credits' | 'sword' | 'check' | 'close' | 'camp'

const PATHS: Record<IconName, React.ReactNode> = {
  today: <><path d="M4 4h16v16H4z" /><path d="M4 9h16" /><path d="M8 13h3M8 16h6" /></>,
  boss: <><path d="M5 10a7 7 0 0 1 14 0v4l-2 1v4H7v-4l-2-1z" /><path d="M9 11h2v2H9zM13 11h2v2h-2z" /><path d="M10 18v-2M14 18v-2" /></>,
  hero: <><path d="M9 4h6v6H9z" /><path d="M5 20v-4h14v4" /><path d="M8 16v-2h8v2" /></>,
  skills: <><path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z" /></>,
  shop: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  journal: <><path d="M6 3h12v18H6z" /><path d="M9 3v18" /><path d="M12 8h3M12 11h3" /></>,
  calendar: <><path d="M4 5h16v15H4z" /><path d="M4 10h16" /><path d="M8 3v4M16 3v4" /><path d="M8 14h2M12 14h2M8 17h2" /></>,
  stats: <><path d="M4 20h16" /><path d="M6 20v-7h3v7M11 20V8h3v12M16 20v-10h3v10" /></>,
  jobs: <><path d="M4 8h16v11H4z" /><path d="M9 8V5h6v3" /><path d="M4 13h16" /></>,
  more: <><path d="M5 11h3v3H5zM10.5 11h3v3h-3zM16 11h3v3h-3z" /></>,
  coin: <><path d="M8 4h8l4 4v8l-4 4H8l-4-4V8z" /><path d="M12 8v8M10 10h3a1 1 0 0 1 0 2h-2a1 1 0 0 0 0 2h3" /></>,
  flame: <><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" /></>,
  shield: <><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" /></>,
  spark: <><path d="M12 3v6M12 15v6M3 12h6M15 12h6" /><path d="M12 10v4M10 12h4" /></>,
  moon: <><path d="M15 4a8 8 0 1 0 5 12A7 7 0 0 1 15 4z" /></>,
  credits: <><path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" /><path d="M12 11v5M12 8v.5" /></>,
  sword: <><path d="M5 19l9-9M14 10l5-5V4h-1l-5 5" /><path d="M4 16l4 4M7 13l4 4" /></>,
  check: <><path d="M5 12l5 5 9-10" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  camp: <><path d="M3 20h18" /><path d="M5 20l7-14 7 14" /><path d="M10 20l2-5 2 5" /></>,
}

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false" {...rest}>
      {PATHS[name]}
    </svg>
  )
}
