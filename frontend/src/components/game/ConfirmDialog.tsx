'use client'

import { useCallback, useRef, useState } from 'react'
import { GameButton } from './ui'
import { Modal } from './Modal'

export interface ConfirmOptions {
  title: string
  body?: string
  confirmLabel?: string
  /** Destructive actions use the red button. */
  danger?: boolean
}

/**
 * In-app replacement for window.confirm(): styled, keyboard-trapped (via Modal), Escape cancels,
 * focus lands on the safe "Batal" button first.
 *
 *   const { confirm, dialog } = useConfirm()
 *   if (!(await confirm({ title: 'Hapus?', danger: true }))) return
 *   …render {dialog} once in the component.
 */
export function useConfirm() {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => {
    resolver.current = resolve
    setOpts(o)
  }), [])

  const settle = useCallback((ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setOpts(null)
  }, [])

  const dialog = opts && (
    <Modal title={opts.title} onClose={() => settle(false)}>
      <div className="space-y-4">
        <h2 className="font-pixel text-[22px] font-semibold leading-tight text-white">{opts.title}</h2>
        {opts.body && <p className="font-body text-sm leading-relaxed text-lq-body">{opts.body}</p>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <GameButton variant="ghost" onClick={() => settle(false)}>Batal</GameButton>
          <GameButton variant={opts.danger ? 'danger' : 'primary'} onClick={() => settle(true)}>{opts.confirmLabel ?? 'Ya, lanjutkan'}</GameButton>
        </div>
      </div>
    </Modal>
  )

  return { confirm, dialog }
}
