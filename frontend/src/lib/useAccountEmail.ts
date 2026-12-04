'use client'

import { useEffect } from 'react'
import { getMe } from './api'
import { getToken } from './auth'

/** Pre-fills an empty email field with the signed-in account's address, so a purchase lands on it. */
export function useAccountEmail(setEmail: (update: (current: string) => string) => void): void {
  useEffect(() => {
    if (!getToken()) return
    let alive = true
    getMe()
      .then((me) => { if (alive) setEmail((current) => current || me.email) })
      .catch(() => {})
    return () => { alive = false }
  }, [setEmail])
}
