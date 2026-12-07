'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface ModalProps {
  title: string
  onClose: () => void
  children: React.ReactNode
  className?: string
}

/** Accessible dialog: Escape closes, focus moves in and is restored, Tab is trapped. */
export function Modal({ title, onClose, children, className }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const focusables = () => Array.from(ref.current?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter((e) => !e.hasAttribute('disabled'))
    ;(focusables()[0] ?? ref.current)?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
      if (e.key !== 'Tab') return
      const f = focusables()
      if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; prev?.focus?.() }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4" onMouseDown={onClose}>
      {/* Mk42 portrait modal frame (reluma-theme.css .r-portrait-modal): gold border, hard shadow. */}
      <div
        ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className={cn('w-full max-w-lg max-h-[92vh] overflow-y-auto border-2 border-pixel-gold bg-pixel-panel p-5 font-body text-pixel-text shadow-[5px_5px_0_#000a] outline-none sm:p-7', className)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
