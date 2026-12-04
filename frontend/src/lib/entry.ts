'use client'

import { useEffect, useState } from 'react'
import { config } from '@/lib/config'
import { getToken } from '@/lib/auth'

/**
 * Is the payment gateway switched on? The server decides (`PAYMENTS_ENABLED`); the UI only follows it.
 * `null` while unknown. If the request fails we report `true` (the normal, charging behaviour), never a
 * free-access guess: hiding pricing is only done when the server says payments are off.
 */
interface PaymentConfig { enabled: boolean; testMode: boolean }

let paymentsPromise: Promise<PaymentConfig> | null = null
function fetchPaymentConfig(): Promise<PaymentConfig> {
  paymentsPromise ??= fetch(`${config.api.baseUrl}/api/payments/config`)
    .then((r) => (r.ok ? r.json() : { payments_enabled: true }))
    .then((j) => ({ enabled: j.payments_enabled !== false, testMode: j.test_mode === true }))
    .catch(() => ({ enabled: true, testMode: false }))
  return paymentsPromise
}

function usePaymentConfig(): PaymentConfig | null {
  const [value, setValue] = useState<PaymentConfig | null>(null)
  useEffect(() => {
    let alive = true
    fetchPaymentConfig().then((v) => { if (alive) setValue(v) })
    return () => { alive = false }
  }, [])
  return value
}

export function usePaymentsEnabled(): boolean | null {
  return usePaymentConfig()?.enabled ?? null
}

/** True while checkout is the dummy test one, so the pages can say that no money moves. */
export function useTestCheckout(): boolean {
  return usePaymentConfig()?.testMode ?? false
}

/** `null` until the browser has been asked (the token lives in localStorage, so the server can't know). */
export function useLoggedIn(): boolean | null {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  useEffect(() => { setLoggedIn(!!getToken()) }, [])
  return loggedIn
}

/**
 * The one place the public pages send a visitor who wants to begin.
 *  - signed in            → their dashboard (everything starts there)
 *  - signed out, free demo → create an account
 *  - signed out, payments on → choose a plan (payment comes before the account)
 */
export function useEntry(): { href: string; label: string; loggedIn: boolean | null } {
  const loggedIn = useLoggedIn()
  const payments = usePaymentsEnabled()
  if (loggedIn) return { href: '/dashboard', label: 'Open my dashboard', loggedIn }
  if (payments === false) return { href: '/register', label: 'Start free', loggedIn }
  return { href: payments ? '/pricing' : '/create', label: 'Start your journey', loggedIn }
}

/** `?next=` may only point inside this app: a path, never `//host` or `https://…`. */
export function safeNext(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback
  return raw
}

/** The sanitised `?next=` of the current URL (read after mount, so it needs no Suspense boundary). */
export function useNextParam(): string | null {
  const [next, setNext] = useState<string | null>(null)
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('next')
    setNext(raw ? safeNext(raw) : null)
  }, [])
  return next
}
