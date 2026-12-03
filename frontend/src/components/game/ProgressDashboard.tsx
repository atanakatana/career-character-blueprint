'use client'

import { useEffect, useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PageHeader } from './PageHeader'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, fmt, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Analytics } from '@/lib/game/types'

type Range = Analytics['range']
const RANGES: [Range, string][] = [['week', '7 hari'], ['month', '30 hari'], ['quarter', '90 hari']]

function Delta({ n }: { n: number }) {
  if (n === 0) return <span className="text-pixel-muted">sama seperti periode lalu</span>
  return <span className={n > 0 ? 'text-pixel-green' : 'text-pixel-muted'}>{n > 0 ? '▲' : '▼'} {fmt(Math.abs(n))} vs periode lalu</span>
}

function Kpi({ label, value, delta }: { label: string; value: string; delta?: number }) {
  return (
    <div className="pixel-panel-subtle p-3 border-t-4 border-t-pixel-gold">
      <p className="font-body font-semibold text-label text-pixel-muted">{label}</p>
      <p className="font-press text-xl text-pixel-text my-1 leading-none">{value}</p>
      {delta !== undefined && <p className="font-body text-xs"><Delta n={delta} /></p>}
    </div>
  )
}

function BarChart({ data }: { data: Analytics['series'] }) {
  const W = 560, H = 140, pad = 18
  const max = Math.max(1, ...data.map((d) => d.quests))
  const bw = (W - pad * 2) / data.length
  const summary = `Quest per hari, ${fmtDate(data[0].date)} sampai ${fmtDate(data[data.length - 1].date)}: total ${data.reduce((a, d) => a + d.quests, 0)}.`
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="w-full h-auto">
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#2E3B52" strokeWidth="2" />
        {data.map((d, i) => {
          const h = ((H - pad * 2) * d.quests) / max
          return <g key={d.date}>
            <rect x={pad + i * bw + bw * 0.15} y={H - pad - h} width={bw * 0.7} height={h} fill={d.quests ? '#F5C542' : '#2E3B52'}><title>{`${fmtDate(d.date)}: ${d.quests} quest, ${d.xp} XP`}</title></rect>
            {d.journal && <rect x={pad + i * bw + bw * 0.35} y={H - pad + 4} width={bw * 0.3} height={4} fill="#4DA6FF" />}
          </g>
        })}
        <text x={pad} y={12} fill="#8892A4" fontSize="12">maks {max} quest/hari</text>
      </svg>
      <table className="sr-only"><caption>Data quest per hari</caption><thead><tr><th>Tanggal</th><th>Quest</th><th>XP</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.date}><td>{d.date}</td><td>{d.quests}</td><td>{d.xp}</td></tr>)}</tbody></table>
    </figure>
  )
}

function XpLine({ data }: { data: Analytics['series'] }) {
  const W = 560, H = 120, pad = 18
  const max = Math.max(1, data[data.length - 1].cumulative_xp)
  const pts = data.map((d, i) => `${pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1)},${H - pad - ((H - pad * 2) * d.cumulative_xp) / max}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`XP kumulatif dari quest: ${fmt(max === 1 ? 0 : max)} XP dalam periode ini`} className="w-full h-auto">
      <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#2E3B52" strokeWidth="2" />
      <polyline points={pts} fill="none" stroke="#5CE27A" strokeWidth="3" />
    </svg>
  )
}

export function ProgressDashboard() {
  const [range, setRange] = useState<Range>('week')
  const a = useAsync<Analytics>(() => gameApi.analytics(range))
  useEffect(() => { void a.reload() }, [range]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = a.data

  return (
    <div className="space-y-5">
      <PageHeader icon="stats" kicker="Karier" title="Statistik" subtitle="Dihitung dari catatan nyata quest, jurnal, dan boss-mu — tidak ada angka yang diperkirakan.">
        <div role="group" aria-label="Rentang waktu" className="flex gap-1">
          {RANGES.map(([r, label]) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}
              className={cn('px-3 py-2 min-h-touch-sm max-lg:min-h-touch border-2 font-body font-semibold text-label', range === r ? 'border-pixel-gold text-pixel-gold bg-pixel-panel shadow-pixel-sm' : 'border-pixel-border text-pixel-muted hover:text-pixel-text')}>{label}</button>
          ))}
        </div>
      </PageHeader>
      {a.error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{a.error}</p>}
      {a.loading && !d && <p role="status" className="font-body font-semibold text-label text-pixel-muted">Memuat…</p>}
      {d && (
        <>
          {!d.has_data && <PixelPanel variant="accent" padding="sm" role="status"><p className="font-body text-sm">Belum ada quest selesai di periode ini. Grafik akan terisi setelah kamu mengklaim quest pertamamu.</p></PixelPanel>}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="QUEST SELESAI" value={fmt(d.totals.quests)} delta={d.delta.quests} />
            <Kpi label="XP DARI QUEST" value={fmt(d.totals.xp)} delta={d.delta.xp} />
            <Kpi label="HARI AKTIF" value={`${d.totals.active_days}/${d.days}`} delta={d.delta.active_days} />
            <Kpi label="CAPAIAN TARGET" value={`${Math.round(d.totals.target_adherence * 100)}%`} />
          </div>
          <p className="font-body text-xs text-pixel-muted">Capaian target = rata-rata porsi target harian ({d.totals.daily_target} quest/hari) yang tercapai. Streak saat ini {d.streak.current} hari · rekor {d.streak.longest} hari · boss tumbang {d.bosses.defeated}/{d.bosses.fought}.</p>

          <PixelPanel padding="md" className="space-y-2"><h2 className="font-body font-semibold text-label-lg text-pixel-text">Quest per hari</h2><BarChart data={d.series} /><p className="font-body text-xs text-pixel-muted">Garis biru kecil = ada catatan jurnal.</p></PixelPanel>
          <PixelPanel padding="md" className="space-y-2"><h2 className="font-body font-semibold text-label-lg text-pixel-text">XP kumulatif</h2><XpLine data={d.series} /></PixelPanel>

          <div className="grid gap-5 md:grid-cols-2">
            <PixelPanel padding="md" className="space-y-3">
              <h2 className="font-body font-semibold text-label-lg text-pixel-text">Sebaran kategori</h2>
              {d.categories.length === 0 ? <p className="font-body text-sm text-pixel-muted">Belum ada data.</p> : (
                <ul className="space-y-2">
                  {d.categories.map((c) => (
                    <li key={c.category}>
                      <div className="flex justify-between font-body font-semibold text-label"><span style={{ color: CATEGORY_META[c.category].color }}>{c.label}</span><span>{c.count} · {Math.round(c.share * 100)}%</span></div>
                      <div className="h-2 bg-pixel-panel border border-pixel-border"><div className="h-full" style={{ width: `${c.share * 100}%`, background: CATEGORY_META[c.category].color }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </PixelPanel>
            <PixelPanel padding="md" className="space-y-3">
              <h2 className="font-body font-semibold text-label-lg text-pixel-text">Perkembangan atribut</h2>
              <ul className="space-y-2">
                {d.attributes.map((c) => (
                  <li key={c.key}>
                    <div className="flex justify-between font-body font-semibold text-label"><span style={{ color: CATEGORY_META[c.key].color }}>{c.label}</span><span>{c.value}/100</span></div>
                    <div className="h-2 bg-pixel-panel border border-pixel-border"><div className="h-full" style={{ width: `${c.value}%`, background: CATEGORY_META[c.key].color }} /></div>
                  </li>
                ))}
              </ul>
            </PixelPanel>
          </div>

          <PixelPanel padding="md" className="space-y-3">
            <h2 className="font-body font-semibold text-label-lg text-pixel-text">Perbandingan mingguan</h2>
            <div className="overflow-x-auto">
              <table className="w-full font-body text-sm">
                <thead><tr className="text-left font-body font-semibold text-label text-pixel-muted"><th className="py-1">Minggu mulai</th><th>Quest</th><th>XP</th><th>Hari aktif</th></tr></thead>
                <tbody>{d.weekly.map((w) => <tr key={w.week_start} className="border-t border-pixel-border"><td className="py-1.5">{fmtDate(w.week_start)}</td><td>{w.quests}</td><td>{fmt(w.xp)}</td><td>{w.active_days}/7</td></tr>)}</tbody>
              </table>
            </div>
          </PixelPanel>
        </>
      )}
    </div>
  )
}
