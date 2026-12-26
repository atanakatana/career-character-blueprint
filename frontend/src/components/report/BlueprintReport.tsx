'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

import { GameButton, GamePanel, Kicker, gameButtonVariants } from '@/components/game/ui'
import { config } from '@/lib/config'
import { useLoggedIn, usePaymentsEnabled } from '@/lib/entry'
import { isV3 } from '@/lib/types'
import type { BlueprintReportResponse, ReportDataV3 } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ReportContents, type ContentsItem } from './ReportContents'
import { BlindSpots, CareerArenas, CharacterData, Conflict, DailyQuests, Decision, ProfileLines, known } from './ReportSections'

const LIFEQUEST_LOGO = '/game/mk42/brand/lifequest-lantern-icon.webp'
const TRACKER = '/dashboard/tracker'

const CONTENTS: ContentsItem[] = [
  { id: 'character',   num: 'I',   title: 'Character data' },
  { id: 'conflict',    num: 'II',  title: 'Internal conflict' },
  { id: 'profile',     num: 'III', title: 'Profile lines' },
  { id: 'blind-spots', num: 'IV',  title: 'Blind spots' },
  { id: 'careers',     num: 'V',   title: 'Career arenas' },
  { id: 'decisions',   num: 'VI',  title: 'Decision protocol' },
  { id: 'quests',      num: 'VII', title: 'Daily quests' },
  { id: 'next-step',               title: 'Next: LifeQuest' },
]

const linkButton = (variant: 'primary' | 'ghost') => cn(gameButtonVariants({ variant, size: 'md' }), 'no-underline max-sm:w-full')

// ─── Full v3 report ───────────────────────────────────────────────────────────

function V3Report({ report }: { report: BlueprintReportResponse }) {
  const rd  = report.report_data as ReportDataV3
  const sub = report.submission
  const tags = [known(sub.mbti_type), known(sub.hd_type), known(sub.hd_profile)?.split('—')[0].trim()].filter(Boolean)

  // The report arrives after the page has loaded, so the browser cannot honour a #section link by itself.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  return (
    <div className="lq-app min-h-screen bg-pixel-bg">
      <header className="border-b-2 border-pixel-border bg-lq-side">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="Career Blueprint, home" className="flex min-h-touch min-w-0 items-center gap-2.5 no-underline">
            <span aria-hidden="true" className="grid h-8 w-8 flex-none place-items-center bg-pixel-gold font-pixel text-xs font-bold text-pixel-bg shadow-pixel-gold-sm">CC</span>
            <span className="truncate font-pixel text-lg text-pixel-gold">Career Blueprint</span>
          </Link>
          <Link href="/dashboard" className="inline-flex min-h-touch items-center font-body text-sm font-semibold text-lq-nav no-underline hover:text-white">Dashboard</Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
        <ReportContents items={CONTENTS} />

        <main id="main-content" className="min-w-0 space-y-12 pb-16 pt-8 lg:pt-0">
          {/* Cover, title in Press Start as in Ata's design: the title and tagline appear here only (section I used to repeat both). */}
          <div className="space-y-5">
            <div className="text-center">
              <Kicker>Career Blueprint // File found</Kicker>
              <h1 className="mx-auto mt-3 max-w-[720px] text-balance break-words font-press text-[22px] leading-[1.45] text-pixel-gold [text-shadow:3px_3px_0_#C4A03366] sm:text-[30px]">{report.character_title}</h1>
              {rd.character_tagline && <p className="mx-auto mt-3 max-w-[52ch] text-balance font-body text-[17px] italic leading-relaxed text-lq-meta sm:text-lg">&ldquo;{rd.character_tagline}&rdquo;</p>}
              <p className="mt-4 font-body text-sm text-lq-body">Prepared for <b className="break-words text-white">{sub.nickname}</b></p>
              {tags.length > 0 && (
                <ul className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Your types">
                  {tags.map((t) => <li key={t} className="border-2 border-pixel-gold bg-lq-inner px-2.5 py-1 font-body text-[13px] font-bold text-pixel-gold">{t}</li>)}
                </ul>
              )}
            </div>
            <GamePanel className="border-l-4 border-l-pixel-green">
              <Kicker className="mb-2 text-pixel-green">System message</Kicker>
              <p className="font-body text-[15px] leading-[1.7] text-white sm:text-base sm:leading-[1.7]">{rd.system_message}</p>
            </GamePanel>
          </div>

          <CharacterData rd={rd} sub={sub} />
          <Conflict      rd={rd} mbti={sub.mbti_type} hd={sub.hd_type} />
          <ProfileLines  rd={rd} />
          <BlindSpots    rd={rd} />
          <CareerArenas  rd={rd} />
          <Decision      rd={rd} authority={sub.hd_authority} />
          <DailyQuests   rd={rd} />

          <div className="space-y-6">
            <p className="mx-auto max-w-[62ch] text-center font-body text-[17px] font-semibold leading-relaxed text-white">{rd.closing_statement}</p>
            <p className="text-center font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold">✦ The Great Architect ✦</p>
            <NextStep />
          </div>
        </main>
      </div>
    </div>
  )
}

/** The way from the report into LifeQuest, whose daily board takes quests from this blueprint (backend game/career.py). */
function NextStep() {
  const signedOut = useLoggedIn() === false
  const payments = usePaymentsEnabled()
  return (
    <GamePanel as="section" id="next-step" variant="highlight" padding="lg" aria-labelledby="next-step-title" className="scroll-mt-[68px] lg:scroll-mt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LIFEQUEST_LOGO} alt="" width={56} height={56} className="flex-none" />
        <div className="min-w-0 flex-1">
          <Kicker>Your next move</Kicker>
          <h2 id="next-step-title" className="mt-1 font-pixel text-[24px] font-semibold leading-tight text-white sm:text-[28px]">Turn this blueprint into daily quests</h2>
          <p className="mt-2 font-body text-[15px] leading-relaxed text-lq-body">
            LifeQuest puts quests from your blueprint on your board every day. Finish them in real life, earn XP and gold, and level up your character.
            {payments && ' Included in the Blueprint + Habit Tracker plan.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={signedOut ? `/login?next=${encodeURIComponent(TRACKER)}` : TRACKER} className={linkButton('primary')}>{signedOut ? 'Log in to LifeQuest' : 'Open LifeQuest'}</Link>
            <Link href="/create" className={linkButton('ghost')}>New blueprint</Link>
          </div>
        </div>
      </div>
    </GamePanel>
  )
}

// ─── Loading, error and legacy screens ────────────────────────────────────────

function StatusScreen({ title, tone = 'gold', children }: { title: string; tone?: 'gold' | 'red'; children: React.ReactNode }) {
  return (
    <main id="main-content" className="lq-app grid min-h-screen place-items-center bg-pixel-bg px-4">
      <GamePanel padding="lg" className={cn('w-full max-w-[480px] space-y-4 border-l-4', tone === 'red' ? 'border-l-pixel-error' : 'border-l-pixel-gold')}>
        <h1 className="break-words font-pixel text-[24px] font-semibold leading-tight text-white">{title}</h1>
        {children}
      </GamePanel>
    </main>
  )
}

const STATUS_TEXT = 'font-body text-[15px] leading-relaxed text-lq-body'

function LoadingScreen() {
  return (
    <main id="main-content" className="lq-app grid min-h-screen place-items-center bg-pixel-bg px-4">
      <div role="status" className="text-center">
        <span aria-hidden="true" className="mx-auto grid h-14 w-14 place-items-center bg-pixel-gold font-pixel text-xl font-bold text-pixel-bg motion-safe:animate-pulse">CC</span>
        <p className="mt-4 font-body text-sm font-semibold text-lq-meta">Opening your blueprint…</p>
      </div>
    </main>
  )
}

// ─── Main exported component ──────────────────────────────────────────────────

type FetchState = 'loading' | 'not-found' | 'error' | 'ready'

export function BlueprintReport({ token }: { token: string }) {
  const [state,  setState]  = useState<FetchState>('loading')
  const [report, setReport] = useState<BlueprintReportResponse | null>(null)

  useEffect(() => {
    let alive = true
    fetch(`${config.api.baseUrl}/api/reports/${token}`)
      .then(async (res) => {
        if (res.status === 404) { if (alive) setState('not-found'); return }
        if (!res.ok) throw new Error(`Server returned ${res.status}`)
        const data = await res.json() as BlueprintReportResponse
        if (alive) { setReport(data); setState('ready') }
      })
      .catch(() => { if (alive) setState('error') })
    return () => { alive = false }
  }, [token])

  if (state === 'loading') return <LoadingScreen />
  if (state === 'not-found') {
    return (
      <StatusScreen title="Blueprint not found">
        <p className={STATUS_TEXT}>This link is invalid or doesn&rsquo;t exist. Check your email for the correct link.</p>
        <Link href="/" className={linkButton('ghost')}>Back to home</Link>
      </StatusScreen>
    )
  }
  if (state === 'error' || !report) {
    return (
      <StatusScreen title="We couldn’t load your blueprint" tone="red">
        <p role="alert" className={STATUS_TEXT}>Your report is safe. Check your connection and try again in a moment.</p>
        <div className="flex flex-wrap gap-3">
          <GameButton onClick={() => window.location.reload()} className="max-sm:w-full">Try again</GameButton>
          <Link href="/" className={linkButton('ghost')}>Back to home</Link>
        </div>
      </StatusScreen>
    )
  }
  if (isV3(report.report_data)) return <V3Report report={report} />
  return (
    <StatusScreen title={report.character_title}>
      <Kicker>Legacy report</Kicker>
      <p className={STATUS_TEXT}>
        This report was generated with an earlier blueprint format. Regenerate it from the admin panel to get the full v3 Character Blueprint.
      </p>
      <Link href="/" className={linkButton('ghost')}>Back to home</Link>
    </StatusScreen>
  )
}
