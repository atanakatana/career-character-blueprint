'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { RecoverForm } from '@/components/checkout/RecoverForm'
import { getOrder, type Order } from '@/lib/payments'

const ATTEMPTS = 10

/** Where the payment provider sends the buyer back. Only the server's order status is believed. */
export default function CheckoutDonePage() {
  return (
    <AuthLayout>
      <Suspense fallback={null}>
        <CheckoutDone />
      </Suspense>
    </AuthLayout>
  )
}

function CheckoutDone() {
  const ref = useSearchParams().get('ref') ?? ''
  const [order, setOrder] = useState<Order | null>(null)
  const [waiting, setWaiting] = useState(true)

  // The provider's notification can arrive after the buyer does, so ask a few times.
  useEffect(() => {
    if (!ref) { setWaiting(false); return }
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const check = async (attempt: number) => {
      const found = await getOrder(ref).catch(() => null)
      if (!alive) return
      if (found) setOrder(found)
      if (found?.status === 'paid' || attempt >= ATTEMPTS) { setWaiting(false); return }
      timer = setTimeout(() => check(attempt + 1), 3000)
    }
    check(1)
    return () => { alive = false; clearTimeout(timer) }
  }, [ref])

  const paid = order?.status === 'paid'

  return (
    <div className="space-y-5 text-center">
      <h1 className="font-pixel text-base text-pixel-gold">
        {paid ? 'Payment confirmed' : waiting ? 'Checking your payment…' : 'Payment not confirmed yet'}
      </h1>
      <p role="status" className="font-body text-sm text-pixel-muted">
        {paid
          ? order.claimed
            ? 'This purchase is already linked to your account.'
            : `We sent your account link to ${order.email_masked}.`
          : waiting
            ? 'This can take a few seconds.'
            : 'If you completed the payment, the confirmation may still be on its way. You will get an email with your account link.'}
      </p>
      {paid && order.claimed
        ? <Link href="/login" className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body text-sm text-pixel-gold hover:underline">Log in</Link>
        : !waiting && <div className="text-left"><RecoverForm /></div>}
    </div>
  )
}
