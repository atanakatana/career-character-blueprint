'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { useGame } from './GameProvider'
import { PageHeader } from './PageHeader'
import { Icon } from './icons'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { cn } from '@/lib/utils'
import type { SkillNode, SkillTreeView } from '@/lib/game/types'

const STATE_LABEL: Record<SkillNode['state'], string> = { have: 'DIAMBIL ✓', ready: 'AMBIL', wait: 'SP KURANG', locked: 'TERKUNCI' }

export function SkillTree() {
  const { setState, state, toast } = useGame()
  const tree = useAsync<SkillTreeView>(() => gameApi.skills())
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const unlock = async (n: SkillNode) => {
    setBusy(n.id); setMsg('')
    try { const r = await gameApi.unlockSkill(n.id); tree.setData(r.tree); setState(r.state); toast(`${n.name} terbuka`) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Gagal membuka skill.') }
    finally { setBusy('') }
  }

  const t = tree.data
  if (tree.error) return <p role="alert" className="font-body font-semibold text-label text-pixel-error">{tree.error}</p>
  if (!t) return <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat skill tree…</p>

  return (
    <div className="space-y-5">
      <PageHeader icon="skills" kicker="Dunia" title="Skill Tree"
        subtitle="1 SP didapat tiap naik level. Tiap node menaikkan atribut cabangnya — dan atribut itu punya efek nyata.">
        <span className="inline-flex items-center gap-2 px-3 py-2 border-2 border-pixel-green text-pixel-green font-body font-semibold text-label-lg" aria-live="polite">
          <Icon name="spark" size={16} />{t.skill_points} SP tersedia
        </span>
      </PageHeader>
      {state.career.linked && t.branches.some((b) => b.recommended) && (
        <PixelPanel variant="accent" padding="sm" role="note">
          <p className="font-body text-sm">Cabang bertanda <b>★ Disarankan</b> cocok dengan keterampilan di Career Blueprint-mu.</p>
        </PixelPanel>
      )}
      {msg && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</p>}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {t.branches.map((b) => (
          <PixelPanel key={b.id} padding="md" className="space-y-3 relative overflow-hidden" style={{ borderColor: b.recommended ? b.color : undefined }}>
            <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: b.color }} />
            <div>
              <h2 className="font-body font-semibold text-label-lg" style={{ color: b.color }}>{b.name.toUpperCase()}</h2>
              <p className="font-body text-xs text-pixel-muted">Atribut: {b.attribute_label} ({b.attribute_value})</p>
              {b.recommended && <p className="font-body font-semibold text-label text-pixel-gold mt-1">★ DISARANKAN · {b.recommended_reasons.join(', ')}</p>}
            </div>
            <ol className="space-y-2 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-pixel-border before:content-['']">
              {b.nodes.map((n) => (
                <li key={n.id} className={cn('relative ml-6 border-2 p-3 space-y-1.5', n.state === 'have' ? 'border-pixel-green bg-[#16231f]' : n.state === 'ready' ? 'border-pixel-gold bg-pixel-panel-hover' : 'border-pixel-border opacity-80')}>
                  <span aria-hidden className={cn('absolute -left-[1.6rem] top-3 w-4 h-4 border-2 grid place-items-center',
                    n.state === 'have' ? 'border-pixel-green bg-pixel-green text-pixel-bg' : n.state === 'ready' ? 'border-pixel-gold bg-pixel-bg' : 'border-pixel-border bg-pixel-bg')}>
                    {n.state === 'have' && <Icon name="check" size={10} strokeWidth={4} />}
                  </span>
                  <div className="flex justify-between gap-2">
                    <p className="font-body font-semibold text-label text-pixel-text">T{n.tier} · {n.name}</p>
                    <span className="font-body font-semibold text-label text-pixel-muted">{n.cost} SP</span>
                  </div>
                  <p className="font-body text-xs text-pixel-muted">+{n.gain} {b.attribute_label} · {n.desc}</p>
                  {n.state === 'have'
                    ? <p className="font-body font-semibold text-label text-pixel-green">{STATE_LABEL.have}</p>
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
