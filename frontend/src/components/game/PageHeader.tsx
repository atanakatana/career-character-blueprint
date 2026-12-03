import { cn } from '@/lib/utils'
import { Icon, type IconName } from './icons'

/**
 * Shared title block for every tracker screen: icon tile, gold kicker, h1, one-line help and an
 * optional right-hand slot (currency, filters, primary action). Keeps the screens visually one family.
 */
export function PageHeader({ icon, kicker, title, subtitle, children, className }: {
  icon: IconName; kicker: string; title: string; subtitle?: string; children?: React.ReactNode; className?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-3', className)}>
      <div className="flex items-center gap-3 min-w-0">
        <span className="shrink-0 grid place-items-center w-12 h-12 border-2 border-pixel-gold-dark bg-[#141c2b] text-pixel-gold shadow-pixel-sm">
          <Icon name={icon} size={24} />
        </span>
        <div className="min-w-0">
          <p className="font-body font-semibold text-label uppercase tracking-widest text-pixel-gold">{kicker}</p>
          <h1 className="font-pixel text-2xl leading-tight text-pixel-text">{title}</h1>
          {subtitle && <p className="font-body text-sm text-pixel-muted max-w-prose">{subtitle}</p>}
        </div>
      </div>
      {children}
    </header>
  )
}
