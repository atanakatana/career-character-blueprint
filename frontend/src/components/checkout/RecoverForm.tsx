'use client'

import { useState } from 'react'
import { PixelInput } from '@/components/ui/PixelInput'
import { PixelButton } from '@/components/ui/PixelButton'
import { errorText, recoverPurchase } from '@/lib/payments'

/** "I paid but lost the link": the server emails a new one and never says whether a purchase exists. */
export function RecoverForm() {
  const [email, setEmail] = useState('')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setReply('')
    if (!email.trim()) { setError('Enter the email you paid with.'); return }
    setLoading(true)
    try {
      setReply((await recoverPurchase(email)).detail)
    } catch (err) {
      setError(errorText(err, 'Could not send the link. Please try again.'))
    }
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <PixelInput
        label="Already paid? Email me my link"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="your@email.com"
        autoComplete="email"
      />
      {error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{error}</p>}
      {reply && <p role="status" className="font-body font-semibold text-label text-pixel-green">{reply}</p>}
      <PixelButton type="submit" variant="secondary" disabled={loading} className="w-full">
        {loading ? 'Sending…' : 'Send my link'}
      </PixelButton>
    </form>
  )
}
