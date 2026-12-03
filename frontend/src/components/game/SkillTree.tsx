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
 * Skill Tree in the Mk42 layout (legacy-base.html renderSkillTree, ".lq-tree"): one column per branch, the branch
 * glyph and name on top, nodes stacked with connectors. Ata's tree is kept as it is (6 career branches, node names,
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
  const { setState, state } = useGame()
  const tree = useAsync<SkillTreeView>(() => gameApi.skills())
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [pick, setPick] = useState<string | null>(null)

  const unlock = async (n: SkillNode) => {
    setBusy(n.id); setMsg('')
    try { const r = await gameApi.unlockSkill(n.id); tree.setData(r.tree); setState(r.state); setMsg(`✦ ${n.name} terbuka`) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal membuka skill.') }
    finally { setBusy('') }
  }

  const t = tree.data
  if (tree.error) return <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{tree.error}</p>
  if (!t) return <p role="status" className="font-body text-sm text-lq-label">Memuat skill tree…</p>

  // Phone view: the recommended branch first, else the first one.
  const shown = pick ?? (t.branches.find((b) => b.recommended) ?? t.branches[0])?.id ?? 'all'

  const column = (b: SkillBranch) => {
    const meta = CATEGORY_META[b.attribute]
    return (
      <section key={b.id} aria-labelledby={`skill-${b.id}`}
        className={cn('flex-col border-2 bg-lq-inner p-3', shown === 'all' || shown === b.id ? 'flex' : 'hidden md:flex',
          b.recommended ? 'shadow-lq-gold' : 'border-pixel-border')}
        style={b.recommended ? { borderColor: '#F5C542' } : undefined}>
        <header className="border-b-2 border-pixel-border pb-3 text-center">
          <span aria-hidden="true" className="block text-2xl leading-none" style={{ color: b.color }}>{meta.glyph}</span>
          <h2 id={`skill-${b.id}`} className="mt-2 font-body text-xs font-bold uppercase tracking-[1.6px]" style={{ color: b.color }}>{b.name}</h2>
          <p className="mt-1 font-body text-[13px] text-lq-body">Atribut {b.attribute_label} · <b className="tabular-nums text-white">{b.attribute_value}</b></p>
          {b.recommended && (
            <p className="mt-2 font-body text-xs font-bold leading-snug text-pixel-gold">
              ★ Disarankan{b.recommended_reasons.length > 0 && <span className="block font-semibold text-[#F3E3B5]">{b.recommended_reasons.join(', ')}</span>}
            </p>
          )}
        </header>
        <ol className="mt-3 flex flex-1 flex-col">
          {b.nodes.map((n, i) => (
            <li key={n.id} className="flex flex-col items-center">
              {i > 0 && (
                <span aria-hidden="true" className={cn('h-4 border-l-2', b.nodes[i - 1].state === 'have' ? 'border-solid' : 'border-dashed border-lq-line')}
                  style={b.nodes[i - 1].state === 'have' ? { borderColor: b.color } : undefined} />
              )}
              <div className={cn('w-full border-2 px-3 py-3 text-center',
                n.state === 'have' ? 'border-pixel-green bg-[#13261C]' : n.state === 'ready' ? 'border-pixel-gold bg-pixel-panel' : 'border-pixel-border bg-pixel-panel',
                n.state === 'locked' && 'opacity-60')}>
                <p className="font-body text-xs font-bold uppercase tracking-[1.6px] text-lq-label">Tingkat {n.tier}</p>
                <p className="mt-1 font-body text-[15px] font-bold leading-snug text-white">{n.name}</p>
                <p className="mt-0.5 font-body text-[13px] font-semibold tabular-nums">
                  <span style={{ color: b.color }}>+{n.gain} {b.attribute_label}</span><span className="text-lq-label"> · {n.cost} SP</span>
                </p>
                <p className="mt-2 font-body text-xs leading-relaxed text-lq-body">{n.desc}</p>
                <div className="mt-3">
                  {n.state === 'have'
                    ? <p className="font-body text-xs font-bold uppercase tracking-wide text-pixel-green">{ACTION.have(n)}</p>
                    : <GameButton size="sm" variant={n.state === 'ready' ? 'primary' : 'ghost'} className="w-full"
                        disabled={n.state !== 'ready' || busy === n.id} onClick={() => unlock(n)}
                        aria-label={`${ACTION[n.state](n)}: ${n.name}`}>
                        {ACTION[n.state](n)}
                      </GameButton>}
                </div>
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
          <Kicker>Dunia · Skill Tree</Kicker>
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

      {/* Phones: one branch at a time (+ "Semua"), so the page stays short */}
      <div role="group" aria-label="Pilih cabang" className="flex flex-wrap gap-2 md:hidden">
        {[...t.branches.map((b) => ({ id: b.id, label: `${b.recommended ? '★ ' : ''}${b.name}` })), { id: 'all', label: 'Semua' }].map((c) => (
          <button key={c.id} type="button" aria-pressed={shown === c.id} onClick={() => setPick(c.id)}
            className={cn('min-h-11 min-[1000px]:min-h-10 border-2 px-3 py-2 font-body text-sm font-bold',
              shown === c.id ? 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg shadow-lq-btn-sm' : 'border-lq-alt-line bg-lq-alt text-[#EDF1F7] shadow-lq-btn-alt-sm hover:border-lq-line')}>
            {c.label}
          </button>
        ))}
      </div>

      <p role="status" className="font-body text-sm font-semibold text-pixel-gold empty:hidden">{msg}</p>

      <div className="grid items-stretch gap-3 md:grid-cols-2 lg:grid-cols-3 min-[1360px]:grid-cols-6">
        {t.branches.map(column)}
      </div>
    </div>
  )
}
