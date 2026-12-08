import { forwardRef } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * Mk42 panel: square, 2px neutral border, hard pixel shadow (reluma-theme.css .r-card,
 * reluma-mk40.css .r40-panel). Gold border only for the panel that should stand out.
 * Separate from components/ui/PixelPanel, which the landing page and reports still use.
 */
const panelVariants = cva('min-w-0 border-2', {
  variants: {
    variant: {
      default: 'border-pixel-border bg-pixel-panel shadow-lq',
      highlight: 'border-pixel-gold bg-pixel-panel shadow-lq-gold',
      inset: 'border-pixel-border bg-lq-inner',
    },
    padding: {
      none: '',
      sm: 'p-3',
      md: 'p-4 sm:p-[18px]',
      lg: 'p-4 sm:p-[22px]',
    },
  },
  defaultVariants: { variant: 'default', padding: 'md' },
})

type PanelTag = 'div' | 'section' | 'article' | 'aside'

export interface GamePanelProps extends React.HTMLAttributes<HTMLElement>, VariantProps<typeof panelVariants> {
  as?: PanelTag
}

export const GamePanel = forwardRef<HTMLElement, GamePanelProps>(function GamePanel(
  { as: Tag = 'div', variant, padding, className, ...rest }, ref,
) {
  return <Tag ref={ref as React.Ref<HTMLDivElement>} className={cn(panelVariants({ variant, padding }), className)} {...rest} />
})
