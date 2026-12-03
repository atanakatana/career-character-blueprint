'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getMe } from '@/lib/api'
import { gameApi, UpgradeRequiredError } from '@/lib/game/api'
import { fmt } from '@/lib/game/ui'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { buttonVariants } from '@/components/ui/PixelButton'
import { AnimatedSection } from '@/components/ui/AnimatedSection'
import { CharacterSprite } from '@/components/game/CharacterSprite'
import { LevelBadge, XPProgressBar } from '@/components/game/Hud'
import { Icon } from '@/components/game/icons'
import type { Board, GameState } from '@/lib/game/types'
import type { UserProfile } from '@/lib/types'

type Tracker =
  | { kind: 'loading' }
  | { kind: 'locked' }            // not a Pro account (API answered 403 upgrade_required)
  | { kind: 'error' }
  | { kind: 'ready'; state: GameState; board: Board | null }

const KICKER = 'font-body font-semibold text-label uppercase tracking-widest text-pixel-gold'

export default function DashboardPage() {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [error, setError] = useState('')
  const [tracker, setTracker] = useState<Tracker>({ kind: 'loading' })

  useEffect(() => {
    getMe().then(setUser).catch((err) => setError(err instanceof Error ? err.message : 'Could not load your profile.'))
  }, [])

  // Real tracker data: the same server-authoritative endpoints the tracker itself uses.
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const state = await gameApi.state()
        const board = state.onboarded ? await gameApi.board() : null
        if (alive) setTracker({ kind: 'ready', state, board })
      } catch (err) {
        if (alive) setTracker({ kind: err instanceof UpgradeRequiredError ? 'locked' : 'error' })
      }
    })()
    return () => { alive = false }
  }, [])

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5">
      <AnimatedSection>
        <p className={KICKER}>Dashboard</p>
        <h1 className="font-pixel text-2xl text-pixel-text">
          {user ? `Welcome back, ${user.nickname}` : 'Welcome back'}
        </h1>
        {error && <p role="alert" className="mt-2 font-body text-sm text-pixel-error">{error}</p>}
      </AnimatedSection>

      <AnimatedSection delay={0.1}>
        <LifeQuestPanel tracker={tracker} />
      </AnimatedSection>

      <AnimatedSection delay={0.2}>
        <PixelPanel variant="subtle" padding="md" className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h2 className="font-pixel text-lg text-pixel-text">Career Blueprint</h2>
            {tracker.kind === 'ready' && tracker.state.career.linked ? (
              <p className="font-body text-sm text-pixel-muted">
                <b className="text-pixel-text">{tracker.state.career.character_title}</b> · {tracker.state.career.mbti_type} · {tracker.state.career.hd_type}
              </p>
            ) : (
              <p className="font-body text-sm text-pixel-muted">MBTI + Human Design career report, delivered to your inbox.</p>
            )}
          </div>
          <Link href="/create" className={buttonVariants({ variant: 'secondary', size: 'md' })}>New Blueprint</Link>
        </PixelPanel>
      </AnimatedSection>
    </div>
  )
}

function LifeQuestPanel({ tracker }: { tracker: Tracker }) {
  if (tracker.kind === 'loading') {
    return (
      <PixelPanel padding="lg" role="status" aria-label="Loading LifeQuest">
        <p className="font-body text-sm text-pixel-muted">Loading your LifeQuest…</p>
      </PixelPanel>
    )
  }

  if (tracker.kind === 'locked' || tracker.kind === 'error') {
    return (
      <PixelPanel padding="lg" className="space-y-4">
        <p className={KICKER}>{tracker.kind === 'locked' ? 'Pro feature' : 'LifeQuest'}</p>
        <h2 className="font-pixel text-xl text-pixel-text">Habit Tracker</h2>
        <p className="font-body text-sm text-pixel-muted">
          {tracker.kind === 'locked'
            ? 'Turn your daily career-growth actions into quests, XP, and streaks. Included with the Career Blueprint + Habit Tracker plan.'
            : 'We could not load your tracker right now.'}
        </p>
        <Link href={tracker.kind === 'locked' ? '/pricing' : '/dashboard/tracker'} className={buttonVariants({ variant: 'primary', size: 'md' })}>
          {tracker.kind === 'locked' ? 'View plans' : 'Open Tracker'}
        </Link>
      </PixelPanel>
    )
  }

  const { state, board } = tracker
  const p = state.progress
  const c = state.character
  const next = board?.quests.find((q) => !q.completed) ?? null
  const allDone = !!board && board.total > 0 && !next

  return (
    <PixelPanel padding="lg" className="space-y-5">
      {!state.onboarded ? (
        <div className="space-y-4">
          <p className={KICKER}>LifeQuest</p>
          <h2 className="font-pixel text-xl text-pixel-text">Create your character</h2>
          <p className="font-body text-sm text-pixel-muted">Pick a name and a career goal to start earning XP from real actions.</p>
          <Link href="/dashboard/tracker" className={buttonVariants({ variant: 'primary', size: 'md' })}>Start LifeQuest</Link>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <div className="shrink-0 bg-[#141c2b] border-2 border-pixel-border">
              <CharacterSprite look={{ gender: c.gender, hairStyle: c.hair_style, hairColor: c.hair_color, skinTone: c.skin_tone, equipped: state.equipped }} size={72} label={`Character ${c.name ?? ''}`} />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <LevelBadge level={p.level} />
                <span className="font-pixel text-xl text-pixel-text truncate">{c.name}</span>
                <span className="font-body font-semibold text-label uppercase text-pixel-muted">{p.rank.rank}</span>
              </div>
              <XPProgressBar into={p.xp_into_level} need={p.xp_for_next} />
            </div>
          </div>

          <ul className="grid grid-cols-3 gap-2" aria-label="Today at a glance">
            <li className="pixel-panel-subtle p-3 min-w-0">
              <p className="font-body font-semibold text-label text-pixel-muted uppercase">Quests today</p>
              <p className="font-press text-lg text-pixel-gold mt-1">{board ? `${board.done}/${board.total}` : '–'}</p>
            </li>
            <li className="pixel-panel-subtle p-3 min-w-0">
              <p className="font-body font-semibold text-label text-pixel-muted uppercase">Streak</p>
              <p className="font-press text-lg text-pixel-text mt-1 inline-flex items-center gap-1.5"><Icon name="flame" size={16} className="text-[#ff9f43]" />{state.streak.current}</p>
            </li>
            <li className="pixel-panel-subtle p-3 min-w-0">
              <p className="font-body font-semibold text-label text-pixel-muted uppercase">Gold</p>
              <p className="font-press text-lg text-pixel-gold mt-1 inline-flex items-center gap-1.5"><Icon name="coin" size={16} />{fmt(p.gold)}</p>
            </li>
          </ul>

          <div className="border-2 border-pixel-border border-l-4 border-l-pixel-gold bg-[#141c2b] px-4 py-3 space-y-1">
            <p className={KICKER}>{allDone ? 'All done' : 'Next quest'}</p>
            <p className="font-body text-sm text-pixel-text">
              {allDone
                ? 'Every quest for today is complete. Your boss and your character felt it.'
                : next ? <><b>{next.title}</b> <span className="text-pixel-muted">· +{next.xp} XP</span></> : 'Open the tracker to see today’s quests.'}
            </p>
          </div>

          <Link href="/dashboard/tracker" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            {allDone ? 'Open LifeQuest' : 'Continue quest'}
          </Link>
        </>
      )}
    </PixelPanel>
  )
}
