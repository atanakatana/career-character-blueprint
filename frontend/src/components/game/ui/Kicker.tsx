import { cn } from '@/lib/utils'

/** Small gold uppercase label above a heading (reluma-theme.css .r-kicker, 12px floor from Mk42). */
export function Kicker({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <span id={id} className={cn('block font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold', className)}>
      {children}
    </span>
  )
}
