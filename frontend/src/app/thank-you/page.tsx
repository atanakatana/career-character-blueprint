import type { Metadata } from 'next'
import Link from 'next/link'
import { PixelLayout } from '@/components/layout/PixelLayout'
import { PixelPanel }  from '@/components/ui/PixelPanel'
import { buttonVariants } from '@/components/ui/buttonVariants'

export const metadata: Metadata = {
  title: 'Blueprint Requested | Character Career Blueprint',
  // Prevent indexing — this page has no useful content for search
  robots: { index: false },
}

const PROCESSING_STEPS = [
  { label: 'Character data received',    done: true,  active: false },
  { label: 'Our team crafting your codex',     done: false, active: true  },
  { label: 'Blueprint delivered by email', done: false, active: false },
]

export default function ThankYouPage() {
  return (
    <PixelLayout>
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20">

        {/* Quest accepted header */}
        <div className="text-center mb-10 space-y-3">
          <div className="font-vt text-vt-4xl text-pixel-gold animate-pixel-float inline-block">
            ★
          </div>
          <h1 className="font-press text-press-lg text-pixel-gold leading-relaxed">
            Quest Accepted
          </h1>
          <p className="font-vt text-vt-xl text-pixel-muted">
            YOUR BLUEPRINT IS BEING CRAFTED
          </p>
        </div>

        {/* Processing status panel */}
        <PixelPanel className="mb-8">

          {/* Status steps */}
          <div className="space-y-4 mb-6">
            {PROCESSING_STEPS.map((s, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center border border-pixel-border">
                  {s.done ? (
                    <span className="font-body font-semibold text-label text-pixel-green">✓</span>
                  ) : s.active ? (
                    <span className="font-body font-semibold text-label text-pixel-gold animate-pixel-blink">
                      ⬛
                    </span>
                  ) : (
                    <span className="font-body font-semibold text-label text-pixel-border">○</span>
                  )}
                </div>
                <span className={`font-body font-semibold text-label ${
                  s.done   ? 'text-pixel-green' :
                  s.active ? 'text-pixel-gold'  :
                             'text-pixel-muted'
                }`}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>

          <div className="pixel-divider" />

          {/* Estimated time */}
          <div className="mt-4 space-y-3">
            <div className="flex items-start gap-2">
              <span className="font-body font-semibold text-label text-pixel-muted mt-0.5">⏱</span>
              <div>
                <p className="font-body font-semibold text-label text-pixel-text mb-1">
                  Estimated time: less than 24 hours
                </p>
                <p className="font-body text-sm text-pixel-muted leading-relaxed">
                  Our team is synthesising your MBTI type, Human Design configuration, 
                  and career context into a 10-section personalised blueprint.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <span className="font-body font-semibold text-label text-pixel-muted mt-0.5">✉</span>
              <div>
                <p className="font-body font-semibold text-label text-pixel-text mb-1">
                  Check your inbox
                </p>
                <p className="font-body text-sm text-pixel-muted leading-relaxed">
                  Your blueprint link will arrive by email. Check your spam folder 
                  if it doesn&apos;t appear within 3 days.
                </p>
              </div>
            </div>
          </div>
        </PixelPanel>

        {/* What's inside reminder */}
        <PixelPanel variant="subtle" className="mb-8">
          <p className="font-body font-semibold text-label text-pixel-muted mb-3">
            Your blueprint will include:
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {[
              'Character Title',
              'Profile Summary',
              'Capacity & Energy',
              'Blind Spots',
              'Ideal Environment',
              'Career Paths',
              'Long-Term Vision',
              'Skill Roadmap',
              'Decision Guide',
              'Action Plan',
            ].map(item => (
              <div key={item} className="flex items-center gap-1.5">
                <span className="font-body font-semibold text-label text-pixel-green">▸</span>
                <span className="font-body text-xs text-pixel-muted">{item}</span>
              </div>
            ))}
          </div>
        </PixelPanel>

        {/* Navigation */}
        <div className="text-center space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Link href="/dashboard" className={buttonVariants({ variant: 'primary', size: 'md' })}>▶&nbsp; Go to my dashboard</Link>
            <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'md' })}>◀&nbsp; Back to home</Link>
          </div>
          <p className="font-body font-semibold text-label text-pixel-muted">
            You can close this tab — your blueprint will arrive by email.
          </p>
        </div>

      </div>
    </PixelLayout>
  )
}
