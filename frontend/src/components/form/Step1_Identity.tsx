'use client'

import { PixelInput }  from '@/components/ui/PixelInput'
import type { FormState, FormErrors } from '@/lib/validation'

interface Props {
  data:     FormState
  errors:   FormErrors
  onChange: (field: keyof FormState, value: string) => void
  /** The email belongs to the signed-in account and cannot be changed here. */
  emailLocked?: boolean
}

export function Step1_Identity({ data, errors, onChange, emailLocked = false }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <p className="font-vt text-vt-xl text-pixel-gold mb-1">Create Your Character</p>
        <p className="font-body text-sm text-pixel-muted">
          This is who you&apos;ll be known as in your blueprint, and where we&apos;ll send it.
        </p>
      </div>

      <div className="pixel-divider" />

      <div className="space-y-5">
        <PixelInput
          label="Nickname"
          placeholder="How should we address you in the report?"
          value={data.nickname}
          onChange={e => onChange('nickname', e.target.value)}
          error={errors.nickname}
          maxCount={100}
          autoComplete="nickname"
          autoFocus
        />

        <PixelInput
          label="Email Address"
          type="email"
          placeholder="your@email.com"
          value={data.email}
          onChange={e => onChange('email', e.target.value)}
          error={errors.email}
          hint={emailLocked
            ? 'Your account email. Your unique blueprint link will be delivered here.'
            : 'Your unique blueprint link will be delivered here.'}
          autoComplete="email"
          readOnly={emailLocked}
          className={emailLocked ? 'cursor-not-allowed text-pixel-muted' : undefined}
        />
      </div>
    </div>
  )
}
