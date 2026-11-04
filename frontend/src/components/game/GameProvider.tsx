'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { gameApi } from '@/lib/game/api'
import type { CompleteResult, GameContent, GameState } from '@/lib/game/types'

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

  const refresh = useCallback(async () => { setState(await gameApi.state()) }, [])
  const celebrate = useCallback((r: CompleteResult) => {
    if (r.state) setState(r.state)
    if (!r.duplicate) setReward(r)
  }, [])

  const value = useMemo<GameCtx>(() => ({
    state, content, setState, refresh, celebrate, reward, dismissReward: () => setReward(null),
  }), [state, content, refresh, celebrate, reward])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
