'use client'

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { gameApi } from '@/lib/game/api'
import type { CompleteResult, GameContent, GameState } from '@/lib/game/types'

export interface Toast { id: number; text: string; kind: 'success' | 'error' }

interface GameCtx {
  state: GameState
  content: GameContent
  /** Replace the cached state (every mutating endpoint returns a fresh one). */
  setState: (s: GameState) => void
  refresh: () => Promise<void>
  /** Queue a reward summary; shown by <RewardModal/>. */
  celebrate: (r: CompleteResult) => void
  reward: CompleteResult | null
  dismissReward: () => void
  /** Short, non-blocking confirmation (announced politely, auto-dismissed by <ToastHost/>). */
  toast: (text: string, kind?: Toast['kind']) => void
  toasts: Toast[]
  dismissToast: (id: number) => void
}

const Ctx = createContext<GameCtx | null>(null)

export function useGame(): GameCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useGame must be used inside <GameProvider>')
  return c
}

export function GameProvider({ initial, content, children }: { initial: GameState; content: GameContent; children: React.ReactNode }) {
  const [state, setState] = useState(initial)
  const [reward, setReward] = useState<CompleteResult | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const refresh = useCallback(async () => { setState(await gameApi.state()) }, [])
  const celebrate = useCallback((r: CompleteResult) => {
    if (r.state) setState(r.state)
    if (!r.duplicate) setReward(r)
  }, [])

  const toast = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    setToasts((t) => [...t.slice(-2), { id: nextId.current++, text, kind }])   // keep at most 3
  }, [])
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const value = useMemo<GameCtx>(() => ({
    state, content, setState, refresh, celebrate, reward, dismissReward: () => setReward(null),
    toast, toasts, dismissToast,
  }), [state, content, refresh, celebrate, reward, toast, toasts, dismissToast])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
