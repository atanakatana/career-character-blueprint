'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { RecoverForm } from '@/components/checkout/RecoverForm'
import { PixelInput } from '@/components/ui/PixelInput'
import { PixelButton, buttonVariants } from '@/components/ui/PixelButton'
import { getMe, registerUser } from '@/lib/api'
import { clearToken, getToken, setToken } from '@/lib/auth'
import { safeNext, useNextParam, usePaymentsEnabled, useTestCheckout } from '@/lib/entry'
import {
  claimPurchase, errorText, forgetClaim, forgetOrder, keepClaim, lastOrder, lookupClaim,
  pendingClaim, planName, type ClaimInfo,
} from '@/lib/payments'
import { cn } from '@/lib/utils'

/**
 * Payments off (demo phase): anyone can sign up.
 * Payments on: payment comes first, so signing up needs the one-time link from a confirmed purchase.
 */
export default function RegisterPage() {
  const payments = usePaymentsEnabled()
  return (
    <AuthLayout>
      {payments === null ? <Status>Loading…</Status> : payments ? <PaidRegister /> : <FreeRegister />}
    </AuthLayout>
  )
}

function FreeRegister() {
  return (
    <>
      <Heading title="Create your account">
        Free during the demo. Your blueprint and LifeQuest tracker are saved to this email.
      </Heading>
      <AccountForm />
      <LoginPrompt />
    </>
  )
}

function PaidRegister() {
  /** `undefined` while the URL is still being read; `null` when there is no claim link. */
  const [token, setClaimToken] = useState<string | null | undefined>(undefined)
  const [info, setInfo] = useState<ClaimInfo | null>(null)
  const [broken, setBroken] = useState('')

  useEffect(() => {
    // The token travels in the URL fragment. Move it out of the address bar and keep it for this
    // tab, so it survives a detour through the login page.
    const fromUrl = new URLSearchParams(window.location.hash.slice(1)).get('claim')
    if (fromUrl) {
      keepClaim(fromUrl)
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    setClaimToken(fromUrl ?? pendingClaim())
  }, [])

  useEffect(() => {
    if (!token) return
    let alive = true
    lookupClaim(token)
      .then((found) => { if (alive) setInfo(found) })
      .catch((err) => {
        if (!alive) return
        forgetClaim()
        setBroken(errorText(err, 'We could not check your link.'))
      })
    return () => { alive = false }
  }, [token])

  if (token === undefined || (token && !info && !broken)) return <Status>Checking your purchase…</Status>
  if (!token || broken || !info) return <NeedsPurchase problem={broken} />
  if (info.has_account) return <ExistingAccount token={token} info={info} />

  return (
    <>
      <Heading title="Create your account">
        Payment confirmed for {planName(info.tier)}. This account will own the purchase.
      </Heading>
      <AccountForm claim={{ token, email: info.email }} />
      <LoginPrompt />
    </>
  )
}

function NeedsPurchase({ problem }: { problem: string }) {
  const testMode = useTestCheckout()
  const [order, setOrder] = useState<string | null>(null)
  useEffect(() => { setOrder(lastOrder()) }, [])

  return (
    <div className="space-y-5">
      <Heading title="Choose a plan first">
        You create your account after paying, from the link we give you.
      </Heading>
      {problem && <p role="alert" className="text-center font-body font-semibold text-label text-pixel-error">{problem}</p>}
      <Link href="/pricing" className={cn(buttonVariants(), 'w-full')}>See plans</Link>
      {order && (
        <Link href={testMode ? `/checkout/test?order=${order}` : `/checkout/done?ref=${order}`} className={cn(buttonVariants({ variant: 'ghost' }), 'w-full')}>
          Check my last order
        </Link>
      )}
      <div className="border-t border-pixel-border pt-4"><RecoverForm /></div>
      <LoginPrompt />
    </div>
  )
}

/** The buyer already has an account: add the purchase to it instead of creating a second one. */
function ExistingAccount({ token, info }: { token: string; info: ClaimInfo }) {
  const router = useRouter()
  /** `undefined` while checking; `null` when signed out. */
  const [signedInAs, setSignedInAs] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!getToken()) { setSignedInAs(null); return }
    let alive = true
    getMe()
      .then((me) => { if (alive) setSignedInAs(me.email) })
      .catch(() => { if (alive) setSignedInAs(null) })
    return () => { alive = false }
  }, [])

  const add = async () => {
    setError('')
    setLoading(true)
    try {
      await claimPurchase(token)
      forgetClaim()
      forgetOrder()
      router.push('/dashboard')
    } catch (err) {
      setError(errorText(err, 'Could not add the purchase.'))
      setLoading(false)
    }
  }

  const switchAccount = () => {
    clearToken()
    router.push('/login?next=%2Fregister')
  }

  if (signedInAs === undefined) return <Status>Checking your account…</Status>

  return (
    <div className="space-y-4 text-center">
      <Heading title="Add your purchase">
        {planName(info.tier)} was bought for <span className="break-words text-pixel-text">{info.email}</span>.
      </Heading>
      {error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{error}</p>}
      {signedInAs === info.email ? (
        <PixelButton onClick={add} disabled={loading} className="w-full">
          {loading ? 'Adding…' : 'Add to my account'}
        </PixelButton>
      ) : signedInAs ? (
        <>
          <p className="font-body text-sm text-pixel-muted">You are signed in with a different email.</p>
          <PixelButton onClick={switchAccount} className="w-full">Log in with that email</PixelButton>
        </>
      ) : (
        <>
          <p className="font-body text-sm text-pixel-muted">That email already has an account. Log in to add the purchase.</p>
          <Link href="/login?next=%2Fregister" className={cn(buttonVariants(), 'w-full')}>Log in</Link>
        </>
      )}
    </div>
  )
}

function AccountForm({ claim }: { claim?: { token: string; email: string } }) {
  const router = useRouter()
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState(claim?.email ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!nickname.trim()) { setError('Tell us what to call you.'); return }
    if (!email.trim()) { setError('Enter your email.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }

    setLoading(true)
    try {
      const auth = await registerUser({
        email: email.trim(), password, nickname: nickname.trim(), claim_token: claim?.token,
      })
      setToken(auth.access_token)
      forgetClaim()
      forgetOrder()
      // A buyer goes straight on to the questions; otherwise follow `?next=`.
      const next = new URLSearchParams(window.location.search).get('next')
      router.push(safeNext(next, claim ? '/create' : '/dashboard'))
    } catch (err) {
      setError(errorText(err, 'Could not create your account.'))
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PixelInput
        label="Nickname"
        type="text"
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        placeholder="What should we call you?"
        autoComplete="nickname"
      />
      <PixelInput
        label="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="your@email.com"
        autoComplete="email"
        readOnly={!!claim}
        hint={claim ? 'The email you paid with.' : undefined}
      />
      <PixelInput
        label="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="At least 8 characters"
        autoComplete="new-password"
      />
      <PixelInput
        label="Confirm password"
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder="Re-enter your password"
        autoComplete="new-password"
      />

      {error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{error}</p>}

      <PixelButton type="submit" variant="primary" disabled={loading} className="w-full">
        {loading ? 'Creating account…' : 'Create Account'}
      </PixelButton>
    </form>
  )
}

function Heading({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="text-center mb-6">
      <h1 className="font-pixel text-base text-pixel-gold">{title}</h1>
      <p className="mt-2 font-body text-sm text-pixel-muted">{children}</p>
    </div>
  )
}

function LoginPrompt() {
  const next = useNextParam()
  return (
    <p className="mt-6 text-center font-body text-sm text-pixel-muted">
      Already have an account?{' '}
      <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch text-pixel-gold hover:underline">
        Log in
      </Link>
    </p>
  )
}

function Status({ children }: { children: React.ReactNode }) {
  return <p role="status" className="py-6 text-center font-body text-sm text-pixel-muted">{children}</p>
}
