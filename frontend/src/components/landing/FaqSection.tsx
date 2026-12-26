'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus } from 'lucide-react'
import { MagneticButton, ParticleField } from '@/components/ui/motion'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useEntry, usePaymentsEnabled } from '@/lib/entry'
import { fadeUp, staggerContainer, staggerItem, VIEWPORT, EASE_OUT_EXPO } from '@/lib/motion'

const FAQS = [
  { q: 'What exactly is a Career Character Blueprint?', a: 'A 7-section personalised report that treats your career identity like an RPG character sheet — your class, strengths, blind spots, ideal arenas, and a concrete action plan, all derived from your actual personality and energy design.' },
  { q: 'How do MBTI and Human Design work together?', a: 'MBTI maps how you think and decide; Human Design maps how your energy wants to operate. On their own each is partial. Read together, they reveal patterns — synergies and tensions — that neither framework shows alone. Our AI synthesis focuses on that intersection.' },
  { q: 'Do I need to know my Human Design already?', a: 'It helps, but no. The form links you to free tools to find your Type, Authority and Profile in a couple of minutes. If you only know your MBTI, you can still proceed.' },
  { q: 'What happens after I pay?', a: 'You are redirected back to fill in your personality data. Your blueprint is prepared and sent to the email you paid with, typically within 24 hours, as a private shareable link.' },
  { q: 'What is the RPG Habit Tracker?', a: 'The Blueprint + Habit Tracker plan adds a personal dashboard where your blueprint\'s recommendations become completable daily quests — you earn EXP, keep streaks, level up, and track progress toward your career goals.' },
  { q: 'Is my data private?', a: 'Your inputs are used only to generate your report. Your blueprint lives behind a unique unguessable link that only you receive by email.' },
]

// Same questions while the demo is free: the payment answer changes and the tracker is no longer a paid tier.
const FAQS_DEMO = FAQS.map((f) =>
  f.q === 'What happens after I pay?'
    ? { q: 'How much does it cost?', a: 'Nothing right now: the app is in its demo phase. Create a free account, answer the questions, and your blueprint is sent to your email, typically within 24 hours, as a private shareable link.' }
    : f.q === 'What is the RPG Habit Tracker?'
      ? { q: f.q, a: 'LifeQuest is a personal dashboard where your blueprint\'s recommendations become completable daily quests: you earn EXP, keep streaks, level up, and track progress toward your career goals. It is included free during the demo.' }
      : f,
)

export function FaqSection() {
  const reduced = usePrefersReducedMotion()
  const router = useRouter()
  const entry = useEntry()
  const payments = usePaymentsEnabled()
  const faqs = payments === false ? FAQS_DEMO : FAQS
  const [open, setOpen] = useState<number | null>(0)

  return (
    <section id="faq" className="relative px-4 py-28 sm:px-6" aria-label="Frequently asked questions">
      <div className="mx-auto max-w-3xl">
        <motion.div className="mb-12 text-center" variants={fadeUp} initial="hidden" whileInView="visible" viewport={VIEWPORT}>
          <p className="mb-3 font-body font-semibold text-label uppercase tracking-widest text-pixel-muted">Before you begin</p>
          <h2 className="font-pixel text-3xl text-pixel-text sm:text-4xl">
            Frequently asked <span className="fx-gradient-text">questions</span>
          </h2>
        </motion.div>

        <motion.div
          className="space-y-3"
          variants={staggerContainer} custom={0.06}
          initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-8%' }}
        >
          {faqs.map((item, i) => {
            const isOpen = open === i
            return (
              <motion.div key={item.q} variants={staggerItem}>
                <div className={`border-2 bg-pixel-panel transition-colors duration-300 ${isOpen ? 'border-pixel-gold' : 'border-pixel-border'}`}
                     style={{ boxShadow: '3px 3px 0 rgba(0,0,0,0.5)' }}>
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left"
                  >
                    <span className={`font-body font-semibold text-label leading-relaxed ${isOpen ? 'text-pixel-gold' : 'text-pixel-text'}`}>
                      {item.q}
                    </span>
                    <motion.span
                      aria-hidden
                      animate={{ rotate: isOpen ? 135 : 0 }}
                      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                      className={`flex-shrink-0 ${isOpen ? 'text-pixel-gold' : 'text-pixel-muted'}`}
                    >
                      <Plus className="h-4 w-4" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-panel-${i}`}
                        key="content"
                        initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                        className="overflow-hidden"
                      >
                        <p className="px-4 pb-4 font-body text-sm leading-relaxed text-pixel-muted">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )
          })}
        </motion.div>
      </div>

      {/* ── Closing band with floating background ─────────────────────── */}
      <div className="relative mx-auto mt-24 max-w-4xl overflow-hidden border-2 border-pixel-gold bg-pixel-panel"
           style={{ boxShadow: '6px 6px 0 rgba(0,0,0,0.6)' }}>
        <div className="pointer-events-none absolute inset-0 opacity-70" aria-hidden>
          <ParticleField density={6} parallax={8} colors={['#F5C542', '#4DA6FF']} />
        </div>
        <div className="pointer-events-none absolute inset-0" aria-hidden
             style={{ background: 'radial-gradient(ellipse 60% 80% at 50% 50%, rgba(245,197,66,0.08), transparent 70%)' }} />

        <motion.div
          className="relative px-6 py-14 text-center"
          variants={fadeUp} initial="hidden" whileInView="visible" viewport={VIEWPORT}
        >
          <span className="pixel-tag animate-pixel-pulse">READY?</span>
          <h3 className="mx-auto mt-5 max-w-xl font-pixel text-2xl leading-tight text-pixel-text sm:text-3xl">
            Your career codex is waiting to be <span className="fx-gradient-text">written</span>
          </h3>
          <p className="mx-auto mt-4 max-w-md font-body text-sm text-pixel-muted">
            Answer 9 questions. Receive a report built from who you actually are.
          </p>
          <div className="mt-8 flex justify-center">
            <MagneticButton
              onClick={() => router.push(entry.href)}
              aria-label={entry.label}
              className="pixel-btn-primary px-7 py-3.5 text-press-base min-h-touch"
            >
              <span className="inline-flex items-center gap-2">▶ {entry.label}</span>
            </MagneticButton>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
