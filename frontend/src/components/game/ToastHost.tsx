'use client'

import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import { useGame, type Toast } from './GameProvider'
import { Icon } from './icons'

const LIFETIME_MS = 4000

function ToastItem({ t, onDone }: { t: Toast; onDone: () => void }) {
  useEffect(() => {
    // Errors stay a little longer: they usually need to be read, not just seen.
    const id = window.setTimeout(onDone, t.kind === 'error' ? LIFETIME_MS + 2000 : LIFETIME_MS)
    return () => window.clearTimeout(id)
  }, [t.kind, onDone])

  return (
    <li className={cn(
      'pointer-events-auto flex items-center gap-3 pl-3 pr-1 border-2 bg-pixel-panel shadow-pixel motion-safe:animate-pixel-slide-in',
      t.kind === 'error' ? 'border-pixel-error' : 'border-pixel-gold',
    )}>
      <Icon name={t.kind === 'error' ? 'close' : 'check'} size={16} className={t.kind === 'error' ? 'text-pixel-error' : 'text-pixel-green'} />
      <p className="flex-1 min-w-0 py-2.5 font-body font-semibold text-sm text-pixel-text">{t.text}</p>
      <button type="button" onClick={onDone} aria-label="Tutup notifikasi"
        className="shrink-0 grid place-items-center min-w-touch-sm min-h-touch-sm max-lg:min-w-touch max-lg:min-h-touch text-pixel-muted hover:text-pixel-text">
        <Icon name="close" size={14} />
      </button>
    </li>
  )
}

/**
 * Fixed notification stack: above the phone tab bar, bottom-right on desktop.
 * The list is an aria-live region so screen readers hear confirmations without focus moving.
 */
export function ToastHost() {
  const { toasts, dismissToast } = useGame()
  return (
    <ul role="status" aria-live="polite" aria-label="Notifikasi"
      className="pointer-events-none fixed z-toast inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-96 flex flex-col gap-2">
      {toasts.map((t) => <ToastItem key={t.id} t={t} onDone={() => dismissToast(t.id)} />)}
    </ul>
  )
}
