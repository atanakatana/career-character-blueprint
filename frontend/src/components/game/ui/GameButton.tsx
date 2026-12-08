import { forwardRef } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * Mk42 buttons (reluma-theme.css .r-btn / .alt / .ghost): Inter bold, square, hard shadow that
 * shrinks on hover and disappears on press. Min height 40px (sm) / 46px (md) for touch.
 * Separate from components/ui/PixelButton, which the rest of the site still uses.
 */
export const gameButtonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 border-2 font-body font-bold leading-[1.35] text-center',
    'transition-[transform,box-shadow] duration-75 motion-reduce:transition-none',
    'enabled:hover:translate-x-px enabled:hover:translate-y-px',
    'enabled:active:translate-x-[3px] enabled:active:translate-y-[3px] enabled:active:shadow-none',
    'disabled:cursor-not-allowed disabled:opacity-45',
  ],
  {
    variants: {
      variant: {
        primary: 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg shadow-lq-btn enabled:hover:shadow-lq-btn-sm',
        alt: 'border-lq-alt-line bg-lq-alt text-[#EDF1F7] shadow-lq-btn-alt enabled:hover:shadow-lq-btn-alt-sm',
        ghost: 'border-pixel-border bg-transparent text-[#B6C6DE] shadow-lq-btn-alt-sm enabled:hover:border-lq-line enabled:hover:text-white',
        danger: 'border-[#B91C1C] bg-pixel-error text-white shadow-lq-btn-danger',
      },
      size: {
        sm: 'min-h-11 min-[1000px]:min-h-10 px-3 py-1.5 text-xs', // Mk42 touch rule: 44px below 1000px, 40px above
        md: 'min-h-[46px] px-4 py-2 text-sm',
        lg: 'min-h-[52px] px-5 py-2.5 text-[15px]',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export interface GameButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof gameButtonVariants> {}

export const GameButton = forwardRef<HTMLButtonElement, GameButtonProps>(function GameButton(
  { variant, size, className, type = 'button', ...rest }, ref,
) {
  return <button ref={ref} type={type} className={cn(gameButtonVariants({ variant, size }), className)} {...rest} />
})
