'use client'

import { useState } from 'react'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { SkillBranch, SkillNode, SkillTreeView } from '@/lib/game/types'
import { GameButton, Kicker } from './ui'

/*
 * Skill Tree: Mk42 look (neutral panels, Inter, attribute colours) with Ata's sprint17 branch layout, decided with
 * Alex: 3 branches per row (2 rows), each node on a progress rail with a marker (✓ taken, gold = can take,
 * grey = locked) and its name + cost on one line. Mk42 itself shows the 6 branches as one row of columns, which
 * left ~165-180px per column and wrapped node names. Ata's tree is kept as it is (6 career branches, node names,
 * costs, "★ Disarankan" from the Blueprint). Not carried over: Mk42's 5 attribute branches, English node names,
 * per-node lore (written for Mk42's own nodes), and the "pakai di cabang terlemah" hint.
 * Phones show one branch at a time with chips (+ "Semua"), like the Toko tabs; from md up every branch is shown.
 */
const ACTION: Record<SkillNode['state'], (n: SkillNode) => string> = {
  have: () => '✓ Diambil',
  ready: (n) => `Ambil · ${n.cost} SP`,
  wait: (n) => `Butuh ${n.cost} SP`,
  locked: () => 'Terkunci',
}

export function SkillTree() {
  const { setState, state, toast, toastAchievements } = useGame()
  const tree = useAsync<SkillTreeView>(() => gameApi.skills())
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [pick, setPick] = useState<string | null>(null)

  const unlock = async (n: SkillNode) => {
    setBusy(n.id); setMsg('')
    try { const r = await gameApi.unlockSkill(n.id); tree.setData(r.tree); setState(r.state); toast(`${n.name} terbuka`); toastAchievements(r.achievements) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal membuka skill.') }
    finally { setBusy('') }
  }

  const t = tree.data
  if (tree.error) return <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{tree.error}</p>
  if (!t) return <p role="status" className="font-body text-sm text-lq-label">Memuat skill tree…</p>

  // Phone view: the recommended branch first, else the first one.
  const shown = pick ?? (t.branches.find((b) => b.recommended) ?? t.branches[0])?.id ?? 'all'

  const column = (b: SkillBranch) => {
    // Colour = the branch's attribute colour (CATEGORY_META), as on Karakter and the quest cards. The server's own
    // branch colours disagree for 3 branches (knowledge/social/focus), so b.color is not used here.
    const meta = CATEGORY_META[b.attribute]
    const taken = b.nodes.filter((n) => n.state === 'have').length
    return (
      <section key={b.id} aria-labelledby={`skill-${b.id}`}
        className={cn('relative flex-col overflow-hidden border-2 bg-lq-inner p-4 pt-5', shown === 'all' || shown === b.id ? 'flex' : 'hidden md:flex',
          b.recommended ? 'shadow-lq-gold' : 'border-pixel-border')}
        style={b.recommended ? { borderColor: '#F5C542' } : undefined}>
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ background: meta.color }} />
        <header className="flex items-start justify-between gap-3 border-b-2 border-pixel-border pb-3">
          <div className="min-w-0">
            <h2 id={`skill-${b.id}`} className="flex items-center gap-2 font-body text-[13px] font-bold uppercase tracking-[1.4px]" style={{ color: meta.color }}>
              <span aria-hidden="true" className="text-lg leading-none">{meta.glyph}</span>{b.name}
            </h2>
            <p className="mt-1 font-body text-[13px] text-lq-body">Atribut {b.attribute_label} · <b className="tabular-nums text-white">{b.attribute_value}</b></p>
          </div>
          <span className="flex-none font-body text-xs font-bold tabular-nums text-lq-label" aria-label={`${taken} dari ${b.nodes.length} tingkat diambil`}>{taken}/{b.nodes.length}</span>
        </header>
        {b.recommended && (
          <p className="mt-3 font-body text-xs font-bold leading-snug text-pixel-gold">
            ★ Disarankan{b.recommended_reasons.length > 0 && <span className="font-semibold text-[#F3E3B5]"> · {b.recommended_reasons.join(', ')}</span>}
          </p>
        )}
        {/* Progress rail (Ata): a line down the left with one marker per tier */}
        <ol className="relative mt-4 flex flex-1 flex-col gap-3">
          <span aria-hidden="true" className="absolute bottom-4 left-[9px] top-4 w-0.5 bg-pixel-border" />
          {b.nodes.map((n) => (
            <li key={n.id} className="relative pl-8">
              <span aria-hidden="true" className={cn('absolute left-0 top-3.5 grid h-5 w-5 place-items-center border-2 font-body text-xs font-black leading-none',
                n.state === 'have' ? 'text-pixel-bg' : n.state === 'ready' ? 'border-pixel-gold bg-lq-inner' : 'border-lq-line bg-lq-inner')}
                style={n.state === 'have' ? { background: meta.color, borderColor: meta.color } : undefined}>
                {n.state === 'have' ? '✓' : ''}
              </span>
              <div className={cn('border-2 px-3 py-2.5',
                n.state === 'have' ? 'border-[#2F6B44] bg-[#13261C]' : n.state === 'ready' ? 'border-pixel-gold bg-pixel-panel' : 'border-pixel-border bg-pixel-panel',
                n.state === 'locked' && 'opacity-60')}>
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-body text-[15px] font-bold leading-snug text-white">{n.name}</span>
                  <span className="flex-none font-body text-xs font-bold tabular-nums text-lq-label">{n.cost} SP</span>
                </p>
                <p className="mt-0.5 font-body text-xs font-semibold">
                  <span className="text-lq-label">Tingkat {n.tier} · </span><span className="tabular-nums" style={{ color: meta.color }}>+{n.gain} {b.attribute_label}</span>
                </p>
                <p className="mt-1.5 font-body text-xs leading-relaxed text-lq-body">{n.desc}</p>
                {n.state === 'have'
                  ? <p className="mt-2 font-body text-xs font-bold uppercase tracking-wide text-pixel-green">{ACTION.have(n)}</p>
                  : <GameButton size="sm" variant={n.state === 'ready' ? 'primary' : 'ghost'} className="mt-2.5"
                      disabled={n.state !== 'ready' || busy === n.id} onClick={() => unlock(n)}
                      aria-label={`${ACTION[n.state](n)}: ${n.name}`}>
                      {ACTION[n.state](n)}
                    </GameButton>}
              </div>
            </li>
          ))}
        </ol>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Kicker>Dunia · Skill</Kicker>
          <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Skill Tree</h1>
          <p className="max-w-[62ch] font-body text-[15px] leading-relaxed text-lq-body">1 SP didapat tiap naik level. Tiap node menaikkan atribut cabangnya, dan atribut itu punya efek nyata.</p>
        </div>
        <div className="flex-none self-start text-left sm:self-end sm:text-right">
          <span className="inline-block border-2 border-[#2F6EA8] bg-pixel-blue px-3 py-1.5 font-body text-base font-extrabold tabular-nums text-pixel-bg" aria-live="polite">
            ✦ {t.skill_points} SP tersedia
          </span>
          <p className="mt-1 font-body text-xs tabular-nums text-lq-label">{t.earned} SP didapat · {t.spent} dipakai</p>
        </div>
      </header>

      {state.career.linked && t.branches.some((b) => b.recommended) && (
        <p role="note" className="border-2 border-pixel-border border-l-4 border-l-pixel-gold bg-pixel-panel px-3.5 py-2.5 font-body text-sm leading-relaxed text-lq-meta">
          Cabang bertanda <b className="text-pixel-gold">★ Disarankan</b> cocok dengan keterampilan di Career Blueprint-mu.
        </p>
      )}

      {/* Phones: one branch at a time. Equal-width 2-column grid (with the attribute glyph in its colour) so the
          7 chips line up instead of wrapping raggedly; "Semua cabang" spans the last row. */}
      <div role="group" aria-label="Pilih cabang" className="grid grid-cols-2 gap-2 md:hidden">
        {[...t.branches.map((b) => ({ id: b.id, label: b.name, glyph: CATEGORY_META[b.attribute].glyph, color: CATEGORY_META[b.attribute].color, star: b.recommended })),
          { id: 'all', label: 'Semua cabang', glyph: '', color: '', star: false }].map((c) => {
          const on = shown === c.id
          return (
            <button key={c.id} type="button" aria-pressed={on} onClick={() => setPick(c.id)}
              className={cn('flex min-h-11 items-center gap-2 border-2 px-3 py-2 text-left font-body text-sm font-bold',
                c.id === 'all' && 'col-span-2 justify-center',
                on ? 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg shadow-lq-btn-sm' : 'border-lq-alt-line bg-lq-alt text-[#EDF1F7] shadow-lq-btn-alt-sm hover:border-lq-line')}>
              {c.glyph && <span aria-hidden="true" className="flex-none text-base leading-none" style={on ? undefined : { color: c.color }}>{c.glyph}</span>}
              <span className="min-w-0 truncate">{c.label}</span>
              {c.star && <span className="ml-auto flex-none" aria-label="disarankan">★</span>}
            </button>
          )
        })}
      </div>

      {msg && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</p>}

      {/* 3 branches per row from 1024px (2 rows), 2 per row on tablets, one at a time on phones (chips above) */}
      <div className="grid items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
        {t.branches.map(column)}
      </div>
    </div>
  )
}
