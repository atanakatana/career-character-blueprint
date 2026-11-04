'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { cn } from '@/lib/utils'
import type { SkillNode, SkillTreeView } from '@/lib/game/types'

const STATE_LABEL: Record<SkillNode['state'], string> = { have: 'DIAMBIL ✓', ready: 'AMBIL', wait: 'SP KURANG', locked: 'TERKUNCI' }

export function SkillTree() {
  const { setState, state } = useGame()
  const tree = useAsync<SkillTreeView>(() => gameApi.skills())
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const unlock = async (n: SkillNode) => {
    setBusy(n.id); setMsg('')
    try { const r = await gameApi.unlockSkill(n.id); tree.setData(r.tree); setState(r.state); setMsg(`✦ ${n.name} terbuka`) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal membuka skill.') }
    finally { setBusy('') }
  }

  const t = tree.data
  if (tree.error) return <p role="alert" className="font-press text-[0.4rem] text-pixel-error">{tree.error}</p>
  if (!t) return <p role="status" className="font-press text-[0.4rem] text-pixel-muted">Memuat skill tree…</p>

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-pixel text-xl text-pixel-text">Skill Tree</h1>
          <p className="font-body text-sm text-pixel-muted">1 SP didapat tiap naik level. Tiap node menaikkan atribut cabangnya — dan atribut itu punya efek nyata.</p>
        </div>
        <span className="font-press text-[0.5rem] text-pixel-green" aria-live="polite">✦ {t.skill_points} SP tersedia</span>
      </header>
      {state.career.linked && t.branches.some((b) => b.recommended) && (
        <PixelPanel variant="accent" padding="sm" role="note">
          <p className="font-body text-sm">Cabang bertanda <b>★ Disarankan</b> cocok dengan keterampilan di Career Blueprint-mu.</p>
        </PixelPanel>
      )}
      {msg && <p role="status" className="font-body text-sm text-pixel-gold">{msg}</p>}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {t.branches.map((b) => (
          <PixelPanel key={b.id} padding="md" className="space-y-3" style={{ borderColor: b.recommended ? b.color : undefined }}>
            <div>
              <h2 className="font-press text-[0.55rem]" style={{ color: b.color }}>{b.name.toUpperCase()}</h2>
              <p className="font-body text-xs text-pixel-muted">Atribut: {b.attribute_label} ({b.attribute_value})</p>
              {b.recommended && <p className="font-press text-[0.36rem] text-pixel-gold mt-1">★ DISARANKAN · {b.recommended_reasons.join(', ')}</p>}
            </div>
            <ol className="space-y-2">
              {b.nodes.map((n) => (
                <li key={n.id} className={cn('border-2 p-3 space-y-1.5', n.state === 'have' ? 'border-pixel-green' : n.state === 'ready' ? 'border-pixel-gold' : 'border-pixel-border opacity-80')}>
                  <div className="flex justify-between gap-2">
                    <p className="font-press text-[0.42rem] text-pixel-text">T{n.tier} · {n.name}</p>
                    <span className="font-press text-[0.36rem] text-pixel-muted">{n.cost} SP</span>
                  </div>
                  <p className="font-body text-xs text-pixel-muted">+{n.gain} {b.attribute_label} · {n.desc}</p>
                  {n.state === 'have'
                    ? <p className="font-press text-[0.36rem] text-pixel-green">{STATE_LABEL.have}</p>
                    : <PixelButton size="sm" variant={n.state === 'ready' ? 'primary' : 'ghost'} disabled={n.state !== 'ready' || busy === n.id}
                        onClick={() => unlock(n)} aria-label={`${STATE_LABEL[n.state]}: ${n.name}`}>{STATE_LABEL[n.state]}</PixelButton>}
                </li>
              ))}
            </ol>
          </PixelPanel>
        ))}
      </div>
    </div>
  )
}
