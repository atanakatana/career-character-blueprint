'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { RecoverForm } from '@/components/checkout/RecoverForm'
import { PixelButton, buttonVariants } from '@/components/ui/PixelButton'
import { cn } from '@/lib/utils'
import { confirmDummy, errorText, forgetOrder, getOrder, planName, type Order } from '@/lib/payments'

/** The dummy checkout used for user testing. It stands where the payment provider's page will be. */
export default function TestCheckoutPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<Note>Loading your order…</Note>}>
        <TestCheckout />
      </Suspense>
    </AuthLayout>
  )
}

function TestCheckout() {
  const orderId = useSearchParams().get('order') ?? ''
  const [order, setOrder] = useState<Order | null>(null)
  const [claimUrl, setClaimUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!orderId) { setError('This page needs an order. Start from the pricing page.'); return }
    let alive = true
    getOrder(orderId)
      .then((o) => { if (alive) setOrder(o) })
      .catch((err) => { if (alive) setError(errorText(err, 'Could not load your order.')) })
    return () => { alive = false }
  }, [orderId])

  const decide = async (outcome: 'paid' | 'failed' | 'cancelled') => {
    setError('')
    setBusy(true)
    try {
      const result = await confirmDummy(orderId, outcome)
      setClaimUrl(result.claim_url)
      setOrder(await getOrder(orderId))
      if (result.status !== 'paid') forgetOrder()
    } catch (err) {
      setError(errorText(err, 'Could not update the order.'))
    }
    setBusy(false)
  }

  return (
    <div className="space-y-5">
      <div className="text-center space-y-3">
        <p className="border-2 border-pixel-gold px-3 py-2 font-body font-semibold text-label uppercase tracking-widest text-pixel-gold">
          Test checkout · no money is charged
        </p>
        <h1 className="font-pixel text-base text-pixel-gold">Complete your order</h1>
      </div>

      {order && (
        <dl className="space-y-1 border-y border-pixel-border py-3 font-body text-sm text-pixel-text">
          <Row label="Plan" value={planName(order.tier)} />
          <Row label="Price" value={`Rp ${order.amount.toLocaleString('id-ID')}`} />
          <Row label="Email" value={order.email_masked} />
        </dl>
      )}

      {error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{error}</p>}
      {!order && !error && <Note>Loading your order…</Note>}

      {order && !order.test_mode && <Note>This order is not a test order.</Note>}

      {order?.test_mode && order.status === 'pending' && (
        <div className="flex flex-col gap-3">
          <PixelButton onClick={() => decide('paid')} disabled={busy}>Simulate successful payment</PixelButton>
          <PixelButton variant="secondary" onClick={() => decide('failed')} disabled={busy}>Simulate failed payment</PixelButton>
          <PixelButton variant="ghost" onClick={() => decide('cancelled')} disabled={busy}>Cancel</PixelButton>
        </div>
      )}

      {order?.test_mode && order.status === 'paid' && !order.claimed && (
        <div className="space-y-3 text-center">
          <p role="status" className="font-body font-semibold text-sm text-pixel-green">Test payment confirmed.</p>
          {claimUrl ? (
            <>
              <a href={claimUrl} className={cn(buttonVariants(), 'w-full')}>Continue to your account</a>
              <Note>This link works once and lasts 72 hours.</Note>
            </>
          ) : (
            <>
              <Note>This purchase is not linked to an account yet.</Note>
              <PixelButton variant="secondary" onClick={() => decide('paid')} disabled={busy} className="w-full">
                Show my account link
              </PixelButton>
              <div className="border-t border-pixel-border pt-3 text-left"><RecoverForm /></div>
            </>
          )}
        </div>
      )}

      {order?.status === 'paid' && order.claimed && (
        <div className="space-y-3 text-center">
          <Note>This order is already linked to an account.</Note>
          <Link href="/login" className={cn(buttonVariants(), 'w-full')}>Log in</Link>
        </div>
      )}

      {order && ['failed', 'cancelled', 'expired'].includes(order.status) && (
        <div className="space-y-3 text-center">
          <p role="status" className="font-body font-semibold text-sm text-pixel-error">
            {order.status === 'failed' ? 'The test payment failed.'
              : order.status === 'cancelled' ? 'You cancelled this order.'
              : 'This order has expired.'}
          </p>
          <Note>Nothing was charged and no access was granted.</Note>
        </div>
      )}

      {(!order || order.status !== 'paid') && (
        <div className="text-center">
          <Link href="/pricing" className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-muted hover:text-pixel-gold">
            ◀ Back to pricing
          </Link>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-pixel-muted">{label}</dt>
      <dd className="text-right break-all">{value}</dd>
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-center font-body text-sm text-pixel-muted">{children}</p>
}
