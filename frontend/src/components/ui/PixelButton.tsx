'use client'

import { cn } from '@/lib/utils'
import { cva, type VariantProps } from 'class-variance-authority'
import { ButtonHTMLAttributes, forwardRef } from 'react'

const buttonVariants = cva(
  // Base — handles transitions via .pixel-btn in globals.css
  'pixel-btn disabled:opacity-45 disabled:cursor-not-allowed disabled:!transform-none disabled:!shadow-none',
  {
    variants: {
      variant: {
        primary:   'pixel-btn-primary',
        secondary: 'pixel-btn-secondary',
        ghost:     'pixel-btn-ghost',
        danger:    'pixel-btn-danger',
      },
      size: {
        // Press Start 2P floor is 12px (matches the type floor); min-heights follow the touch-target tokens (40px desktop, 44px phones).
        sm: 'text-press-base px-3 py-2 gap-1.5 min-h-touch-sm max-lg:min-h-touch',
        md: 'text-press-base px-5 py-2.5 gap-2 min-h-touch-sm max-lg:min-h-touch',
        lg: 'text-press-lg px-7 py-3.5 gap-2.5 min-h-touch',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size:    'md',
    },
  }
)

interface PixelButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const PixelButton = forwardRef<HTMLButtonElement, PixelButtonProps>(
  ({ className, variant, size, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {children}
    </button>
  )
)

PixelButton.displayName = 'PixelButton'

export { PixelButton, buttonVariants }
