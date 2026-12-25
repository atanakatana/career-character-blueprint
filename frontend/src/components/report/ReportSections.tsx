import { cn } from '@/lib/utils'
import { GamePanel, Kicker } from '@/components/game/ui'
import type { BlueprintReportResponse, CareerArena, ReportDataV3 } from '@/lib/types'
import { HD_VS, MBTI_VS, type VsSide } from './vsTables'

/*
 * The seven sections of the v3 report, in the tracker's look (Mk42 panels, Inter body, blue-black + gold).
 * Kept from Ata's design: the numbered headers, the VS battle, the Best fit ribbon, the skull blind spots and the
 * yes/no decision flow. Every text comes from ReportDataV3 as it is; only the VS lists are ours (vsTables.ts).
 */

/** The form stores "UNKNOWN" for people who do not know their type yet. */
export const known = (v: string): string | null => (v && v !== 'UNKNOWN' ? v : null)

const BODY = 'font-body text-[15px] leading-[1.7] text-lq-body sm:text-base sm:leading-[1.7]'
// Names written by the AI are often in capitals; Pixelify Sans draws B like G and C like O, so they use Inter.
const NAME = 'break-words font-body font-extrabold leading-snug'
const LABEL = 'font-body text-xs font-bold uppercase tracking-[1.2px]'

function Section({ id, num, title, children }: { id: string; num: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[68px] space-y-4 lg:scroll-mt-6">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-9 min-w-9 flex-none place-items-center bg-pixel-gold px-2 font-body text-sm font-bold text-pixel-bg">{num}</span>
        <h2 id={`${id}-title`} className="font-pixel text-[24px] font-semibold leading-tight text-white sm:text-[28px]">{title}</h2>
        <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-pixel-border max-sm:hidden" />
      </div>
      {children}
    </section>
  )
}

export function CharacterData({ rd, sub }: { rd: ReportDataV3; sub: BlueprintReportResponse['submission'] }) {
  const rows = [
    ['Character code', [known(sub.mbti_type), known(sub.hd_type)].filter(Boolean).join(' × ')],
    ['Interaction style (profile)', known(sub.hd_profile)],
    ['Primary domain', rd.character_domain],
    ['Authority', known(sub.hd_authority)],
  ]
  return (
    <Section id="character" num="I" title="Character data">
      <dl className="grid gap-2.5 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="border-2 border-pixel-border bg-lq-inner px-4 py-3">
            <dt className={cn(LABEL, 'text-pixel-blue')}>{k}</dt>
            <dd className={cn('mt-1 break-words font-body text-base font-semibold leading-snug', v ? 'text-white' : 'text-lq-label')}>{v || 'Not provided'}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

function Fighter({ side, tone }: { side: VsSide; tone: 'blue' | 'red' }) {
  return (
    <div className={cn('border-2 p-4', tone === 'blue' ? 'border-pixel-blue bg-pixel-blue/5' : 'border-pixel-error bg-pixel-error/5')}>
      <h3 className={cn(LABEL, tone === 'blue' ? 'text-pixel-blue' : 'text-[#FF8B8B]')}>{side.header}</h3>
      <ul className="mt-2.5 space-y-1.5">
        {side.items.map((t) => (
          <li key={t} className="flex gap-2 font-body text-[15px] leading-normal text-lq-body"><span aria-hidden="true" className="text-lq-label">▸</span>{t}</li>
        ))}
      </ul>
    </div>
  )
}

export function Conflict({ rd, mbti, hd }: { rd: ReportDataV3; mbti: string; hd: string }) {
  const left = MBTI_VS[mbti]
  const right = HD_VS[hd]
  return (
    <Section id="conflict" num="II" title="Internal conflict">
      <GamePanel className="border-l-4 border-l-pixel-blue">
        <Kicker className="mb-2 text-pixel-blue">MBTI vs Human Design: conflict mechanism</Kicker>
        <p className={BODY}>{rd.conflict_mechanism}</p>
      </GamePanel>
      {left && right && (
        <div className="grid items-stretch md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Fighter side={left} tone="blue" />
          <span className="z-[1] -my-3 grid h-11 w-11 -rotate-6 place-items-center place-self-center border-2 border-pixel-gold bg-pixel-bg font-pixel text-lg font-bold text-pixel-gold md:-mx-3 md:my-0">VS</span>
          <Fighter side={right} tone="red" />
        </div>
      )}
      {/* Shown for everyone: it used to disappear with the battle when a type was unknown. */}
      <GamePanel variant="inset">
        <Kicker className="mb-2">What it looks like at work</Kicker>
        <p className={cn(BODY, 'text-white')}>{rd.conflict_result}</p>
      </GamePanel>
    </Section>
  )
}

export function ProfileLines({ rd }: { rd: ReportDataV3 }) {
  return (
    <Section id="profile" num="III" title="Profile lines">
      <p className={BODY}>{rd.profile_intro}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {rd.profile_lines.map((l, i) => (
          <GamePanel key={i} as="article" className="flex flex-col">
            <span className={cn('self-start px-2 py-1 font-body text-xs font-bold tracking-wide text-pixel-bg', i === 0 ? 'bg-pixel-gold' : 'bg-pixel-blue')}>{l.line_name}</span>
            <h3 className="mt-3 break-words font-body text-base font-bold leading-snug text-white">{l.title}</h3>
            <p className={cn(BODY, 'mt-2')}>{l.body}</p>
            {l.implication && (
              <p className="mt-3 border-l-4 border-pixel-gold bg-lq-inner px-3.5 py-2.5 font-body text-[15px] leading-relaxed text-lq-body">
                <b className="text-pixel-gold">Implication: </b>{l.implication}
              </p>
            )}
          </GamePanel>
        ))}
      </div>
      <GamePanel variant="highlight">
        <Kicker className="mb-2">Together</Kicker>
        <p className={cn(BODY, 'text-white')}>{rd.profile_synthesis}</p>
      </GamePanel>
    </Section>
  )
}

export function BlindSpots({ rd }: { rd: ReportDataV3 }) {
  return (
    <Section id="blind-spots" num="IV" title="Blind spots">
      <ul className="space-y-3">
        {rd.blind_spots.map((b, i) => (
          <li key={i} className="border-2 border-l-4 border-pixel-border border-l-pixel-error bg-pixel-panel p-4 shadow-lq sm:p-[18px]">
            <h3 className={cn(NAME, 'text-[17px] text-[#FF8B8B]')}><span aria-hidden="true">☠ </span>{b.name}</h3>
            <dl className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-[104px_minmax(0,1fr)] sm:gap-y-3">
              {[['Mechanism', b.mechanism], ['Scenario', b.scenario]].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className={cn(LABEL, 'text-lq-meta sm:pt-1.5')}>{k}</dt>
                  <dd className={cn(BODY, 'max-sm:mb-2')}>{v}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Skills({ label, items, have }: { label: string; items: string[]; have: boolean }) {
  return (
    <div>
      <h4 className={cn(LABEL, have ? 'text-pixel-green' : 'text-pixel-blue')}>{label}</h4>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((s, i) => (
          <li key={i} className={cn('border px-2.5 py-1 font-body text-sm leading-snug text-lq-meta', have ? 'border-pixel-green/50 bg-pixel-green/5' : 'border-pixel-blue/50 bg-pixel-blue/5')}>
            <span aria-hidden="true" className={have ? 'text-pixel-green' : 'text-pixel-blue'}>{have ? '✓ ' : '+ '}</span>{s}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function CareerArenas({ rd }: { rd: ReportDataV3 }) {
  // Best fit first and open; the others keep the server's order, with their details folded to shorten the page.
  const arenas: CareerArena[] = [...rd.career_arenas].sort((a, b) => Number(b.is_best_fit) - Number(a.is_best_fit))
  return (
    <Section id="careers" num="V" title="Career arenas & skill map">
      <p className={BODY}>Matched to your background and the working style that fits your type. These are not generic job listings.</p>
      {arenas.map((a, i) => (
        <GamePanel key={i} as="article" variant={a.is_best_fit ? 'highlight' : 'default'}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className={cn(LABEL, 'text-pixel-blue')}>Arena {String(i + 1).padStart(2, '0')}</span>
            {a.is_best_fit && <span className="bg-pixel-gold px-2 py-0.5 font-body text-xs font-bold tracking-wide text-pixel-bg">★ BEST FIT</span>}
          </div>
          <h3 className={cn(NAME, 'mt-1.5 text-xl text-pixel-gold sm:text-[22px]')}>{a.career_name}</h3>
          {a.career_subtitle && <p className="mt-1 font-body text-[13px] font-semibold text-lq-meta">{a.career_subtitle}</p>}
          <p className={cn(BODY, 'mt-3')}>{a.why_it_fits}</p>
          <details open={i === 0} className="group mt-3 border-t border-pixel-border">
            <summary className="flex min-h-touch cursor-pointer list-none items-center gap-2 pt-1 font-body text-sm font-bold text-lq-meta hover:text-white [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="text-pixel-gold motion-safe:transition-transform group-open:rotate-90">▸</span>Skills and first action
            </summary>
            <div className="space-y-4 pt-2">
              <Skills label="Skills you already have" items={a.existing_skills} have />
              <Skills label="Skills to develop" items={a.skills_to_develop} have={false} />
              <div className="border-l-4 border-pixel-gold bg-lq-inner px-3.5 py-3">
                <h4 className={cn(LABEL, 'text-pixel-gold')}>First action</h4>
                <p className={cn(BODY, 'mt-1')}>{a.first_action}</p>
              </div>
            </div>
          </details>
        </GamePanel>
      ))}
    </Section>
  )
}

export function Decision({ rd, authority }: { rd: ReportDataV3; authority: string }) {
  const signals = [
    { text: rd.decision_yes_signal, verdict: '✓ Yes: move', box: 'border-pixel-green bg-pixel-green/5', tone: 'text-pixel-green' },
    { text: rd.decision_no_signal, verdict: '✕ No: pass', box: 'border-pixel-error bg-pixel-error/5', tone: 'text-[#FF8B8B]' },
  ]
  return (
    <Section id="decisions" num="VI" title="Decision protocol">
      <GamePanel className="border-l-4 border-l-pixel-gold">
        <Kicker className="mb-2">Navigation system{known(authority) && `: ${authority} authority`}</Kicker>
        <p className={BODY}>{rd.decision_intro}</p>
      </GamePanel>
      <GamePanel padding="lg">
        <p className="mx-auto max-w-[520px] border-2 border-pixel-gold bg-lq-inner px-4 py-3 text-center font-body text-base font-semibold leading-relaxed text-white">{rd.decision_question}</p>
        <p aria-hidden="true" className="py-1.5 text-center text-lg text-lq-label">▼</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {signals.map((s) => (
            <div key={s.verdict} className={cn('flex flex-col border-2 p-4 text-center', s.box)}>
              <p className="font-body text-[15px] leading-relaxed text-lq-body">{s.text}</p>
              <p className={cn('mt-auto pt-2.5 font-pixel text-xl font-semibold', s.tone)}>{s.verdict}</p>
            </div>
          ))}
        </div>
      </GamePanel>
      <div className="border-2 border-l-4 border-pixel-border border-l-pixel-error bg-pixel-panel p-4 shadow-lq sm:p-[18px]">
        <p className={cn(LABEL, 'text-lq-meta')}>Your decision trap</p>
        <h3 className={cn(NAME, 'mt-1 text-[17px] text-[#FF8B8B]')}>{rd.decision_trap_name}</h3>
        <p className={cn(BODY, 'mt-2')}>{rd.decision_trap_body}</p>
      </div>
    </Section>
  )
}

export function DailyQuests({ rd }: { rd: ReportDataV3 }) {
  return (
    <Section id="quests" num="VII" title="Daily quests: first moves">
      <ol className="space-y-3">
        {rd.daily_quests.map((q, i) => (
          <li key={i} className="flex gap-3.5 border-2 border-pixel-border bg-pixel-panel p-4 shadow-lq">
            <span aria-hidden="true" className="grid h-9 w-9 flex-none place-items-center border-2 border-pixel-gold font-body text-base font-bold text-pixel-gold">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <h3 className="min-w-0 break-words font-body text-base font-bold leading-snug text-white">{q.name}</h3>
                <p className="font-body text-xs font-bold text-pixel-blue"><span className="sr-only">Time: </span>{q.time_estimate}</p>
              </div>
              <p className={cn(BODY, 'mt-1')}>{q.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}
