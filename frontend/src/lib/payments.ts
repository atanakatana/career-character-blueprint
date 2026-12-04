/**
 * Checkout and claim-link calls. The server decides every outcome: nothing here can mark an order
 * paid or grant access, it only asks and shows the answer.
 */
import { config } from './config'
import { authedFetch } from './auth'

const base = `${config.api.baseUrl}/api/payments`

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired'

export interface Order {
  order_id: string
  tier: string
  amount: number
  status: OrderStatus
  claimed: boolean
  email_masked: string
  test_mode: boolean
}

export interface ClaimInfo {
  email: string
  tier: string
  has_account: boolean
}

const ERRORS: Record<string, string> = {
  payment_required: 'Choose a plan and pay first, then create your account.',
  invalid_claim: 'This link has expired or was already used.',
  claim_email_mismatch: 'This purchase was made for a different email address.',
  order_not_found: 'We could not find that order.',
  payments_disabled: 'Payments are switched off right now.',
}

/** Turns a server error code into a sentence; other text passes through. */
export const errorText = (err: unknown, fallback: string): string =>
  err instanceof Error ? (ERRORS[err.message] ?? err.message) : fallback

export const planName = (tier: string): string =>
  tier === 'tier2' ? 'Blueprint + Habit Tracker' : 'Career Blueprint'

async function read<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const detail = (body as { detail?: unknown }).detail
    if (typeof detail === 'string') throw new Error(ERRORS[detail] ?? detail)
    // Validation errors arrive as a list; the only field a visitor types here is the email.
    if (res.status === 422) throw new Error('Please enter a valid email address.')
    throw new Error(`Request failed (${res.status}).`)
  }
  return res.json() as Promise<T>
}

const post = (path: string, body: unknown) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

// ── Order reference and claim token kept across a closed page or a login detour ──

const ORDER_KEY = 'relumma_last_order'
const CLAIM_KEY = 'relumma_claim'

export const lastOrder = (): string | null => window.localStorage.getItem(ORDER_KEY)
export const forgetOrder = (): void => window.localStorage.removeItem(ORDER_KEY)

export const pendingClaim = (): string | null => window.sessionStorage.getItem(CLAIM_KEY)
export const keepClaim = (token: string): void => window.sessionStorage.setItem(CLAIM_KEY, token)
export const forgetClaim = (): void => window.sessionStorage.removeItem(CLAIM_KEY)

// ── Calls ────────────────────────────────────────────────────────────────────

/** Creates the order and returns the checkout URL to send the buyer to. */
export async function startCheckout(email: string, tier: string): Promise<string> {
  const data = await read<{ order_id: string; payment_url: string }>(await post('/create', { email: email.trim(), tier }))
  window.localStorage.setItem(ORDER_KEY, data.order_id)
  return data.payment_url
}

export async function getOrder(orderId: string): Promise<Order> {
  return read<Order>(await fetch(`${base}/orders/${encodeURIComponent(orderId)}`))
}

export async function confirmDummy(orderId: string, outcome: 'paid' | 'failed' | 'cancelled') {
  return read<{ status: OrderStatus; claim_url: string | null }>(
    await post('/dummy/confirm', { order_id: orderId, outcome }),
  )
}

export async function lookupClaim(token: string): Promise<ClaimInfo> {
  return read<ClaimInfo>(await post('/claim/lookup', { token }))
}

export async function claimPurchase(token: string): Promise<{ tier: string }> {
  return read<{ tier: string }>(await authedFetch(`${base}/claim`, { method: 'POST', body: JSON.stringify({ token }) }))
}

export async function recoverPurchase(email: string): Promise<{ detail: string }> {
  return read<{ detail: string }>(await post('/recover', { email: email.trim() }))
}
