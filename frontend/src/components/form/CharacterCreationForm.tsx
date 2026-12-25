'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'

import { PixelPanel }    from '@/components/ui/PixelPanel'
import { PixelButton }   from '@/components/ui/PixelButton'
import { PixelProgressBar } from '@/components/ui/PixelProgressBar'

import { Step1_Identity }    from './Step1_Identity'
import { Step2_MBTI }        from './Step2_MBTI'
import { Step3_HumanDesign } from './Step3_HumanDesign'
import { Step4_Career }      from './Step4_Career'
import { Step5_Review }      from './Step5_Review'

import {
  INITIAL_FORM_STATE,
  validateStep,
  type FormState,
  type FormErrors,
} from '@/lib/validation'
import { createSubmission } from '@/lib/api'
import type { SubmissionFormData } from '@/lib/types'
import { FORM_STEPS } from '@/lib/constants'

const STEP_LABELS = FORM_STEPS.map(s => s.label)

interface Props {
  /** Signed-in account: fills in the nickname (still editable) and locks the email, which ties the report to it. */
  account?: { email: string; nickname: string }
  /** Verified email of a visitor who is not signed in; stays editable. */
  prefillEmail?: string
}

export function CharacterCreationForm({ account, prefillEmail }: Props) {
  const router = useRouter()
  const [formData, setFormData] = useState<FormState>({
    ...INITIAL_FORM_STATE,
    email:    account?.email ?? prefillEmail ?? '',
    nickname: account?.nickname ?? '',
  })

  const [step,         setStep]         = useState(1)
  const [direction,    setDirection]    = useState<1 | -1>(1)
  const [errors,       setErrors]       = useState<FormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError,  setSubmitError]  = useState<string | null>(null)
  // Bumped on every failed "Next" so focus moves to the first invalid field even if the same errors repeat.
  const [invalidTick,  setInvalidTick]  = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  // New step: move focus to the step container so keyboard/screen-reader users start at its top.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    panelRef.current?.focus({ preventScroll: true })
  }, [step])

  // Failed validation: focus the first invalid field (errors are rendered by then).
  useEffect(() => {
    if (!invalidTick) return
    panelRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [invalidTick])

  // ── Field update ────────────────────────────────────────────────────────────
  const handleChange = useCallback((field: keyof FormState, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear the error for this field immediately on change
    setErrors(prev => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }, [])

  // ── Navigation ──────────────────────────────────────────────────────────────
  const handleNext = useCallback(() => {
    const stepErrors = validateStep(step, formData)
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors)
      setInvalidTick(t => t + 1)
      return
    }
    setErrors({})
    setDirection(1)
    setStep(s => s + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step, formData])

  const handleBack = useCallback(() => {
    setErrors({})
    setDirection(-1)
    setStep(s => s - 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const handleGoToStep = useCallback((target: number) => {
    setErrors({})
    setDirection(target < step ? -1 : 1)
    setStep(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await createSubmission(formData as unknown as SubmissionFormData)
      router.push('/thank-you')
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Submission failed. Please try again.',
      )
      setIsSubmitting(false)
    }
  }, [formData, router])

  // ── Step renderer ───────────────────────────────────────────────────────────
  const stepProps = { data: formData, errors, onChange: handleChange }

  const stepContent: Record<number, React.ReactNode> = {
    1: <Step1_Identity   {...stepProps} emailLocked={!!account} />,
    2: <Step2_MBTI       {...stepProps} />,
    3: <Step3_HumanDesign {...stepProps} />,
    4: <Step4_Career     {...stepProps} />,
    5: (
      <Step5_Review
        data={formData}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onSubmit={handleSubmit}
        onGoToStep={handleGoToStep}
      />
    ),
  }

  const isLastStep  = step === 5
  const isFirstStep = step === 1

  // Slide direction matches navigation direction
  const variants = {
    enter:   (dir: number) => ({ opacity: 0, x: dir > 0 ?  32 : -32 }),
    center:  ()            => ({ opacity: 1, x: 0 }),
    exit:    (dir: number) => ({ opacity: 0, x: dir > 0 ? -32 :  32 }),
  }

  const errorCount = Object.keys(errors).length

  return (
    // One <form> for the whole wizard: Enter in a text field advances (steps 1-4). noValidate keeps our own messages.
    <form
      className="w-full space-y-6"
      noValidate
      onSubmit={e => { e.preventDefault(); if (!isLastStep) handleNext() }}
    >

      {/* Header */}
      <div className="text-center space-y-1">
        <h1 className="font-pixel text-xl text-pixel-gold">Character Career Blueprint</h1>
        <p className="font-body font-semibold text-label text-pixel-muted" aria-live="polite">
          STEP {step} OF {FORM_STEPS.length} — {FORM_STEPS[step - 1].title.toUpperCase()}
        </p>
      </div>

      {/* Progress bar */}
      <PixelProgressBar
        currentStep={step}
        totalSteps={5}
        labels={STEP_LABELS}
      />

      {/* Animated step panel */}
      <PixelPanel ref={panelRef} tabIndex={-1} aria-label={`Step ${step}: ${FORM_STEPS[step - 1].title}`} className="outline-none">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: 'easeInOut' }}
          >
            {stepContent[step]}
          </motion.div>
        </AnimatePresence>
      </PixelPanel>

      {/* Validation summary: announced once per failed attempt, in addition to the per-field messages */}
      {errorCount > 0 && (
        <p role="alert" className="border-2 border-pixel-error bg-pixel-error/10 px-3 py-2 font-body font-semibold text-sm text-pixel-error">
          {errorCount === 1 ? '1 field needs your attention' : `${errorCount} fields need your attention`} — fix {errorCount === 1 ? 'it' : 'them'} to continue.
        </p>
      )}

      {/* Navigation — hidden on Step 5 (has its own submit button) */}
      {!isLastStep && (
        <div className="flex items-center justify-between gap-4">
          {isFirstStep ? (
            <div /> // spacer so Next stays right-aligned on step 1
          ) : (
            <PixelButton
              type="button"
              variant="ghost"
              size="md"
              onClick={handleBack}
              disabled={isSubmitting}
            >
              ◀&nbsp; Back
            </PixelButton>
          )}

          <PixelButton
            type="submit"
            variant="primary"
            size="md"
          >
            {step === 4 ? 'Review ▶' : 'Next ▶'}
          </PixelButton>
        </div>
      )}

      {/* Step 5: only Back button (submit is inside the step) */}
      {isLastStep && (
        <div className="flex">
          <PixelButton
            type="button"
            variant="ghost"
            size="md"
            onClick={handleBack}
            disabled={isSubmitting}
          >
            ◀&nbsp; Back
          </PixelButton>
        </div>
      )}

    </form>
  )
}
