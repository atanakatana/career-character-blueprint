'use client'

import { useEffect, useState } from 'react'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { CATEGORY_META, fmt, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { Analytics } from '@/lib/game/types'
import { GamePanel, Kicker, SectionTitle } from './ui'
import { StatsChart } from './StatsChart'

/*
 * Statistik: a mix decided with Alex (8 Des). Summary = Ata's sprint17 four KPI tiles with "▲/▼ N vs periode lalu",
 * in the Mk42 look, plus one line naming the previous period and its figures (so "8" reads as a change, not a total)
 * and one line of character facts. Charts = ours (axes, dates, tooltip). Data = Ata's analytics (GET /analytics).
 * Not carried over from Mk42: the month picker and "Level 3 → 5" (Mk42 stores a monthly snapshot in the browser;
 * the server has none), the Kalender / Keuangan blocks (not in this endpoint / no such feature) and the copy/CSV
 * buttons. Every figure is shown as the server sends it; the only browser arithmetic is percentages for display.
 */
type Range = Analytics['range']
const RANGES: [Range, string][] = [['week', '7 hari'], ['month', '30 hari'], ['quarter', '90 hari']]
const QUEST_COLOR = '#F5C542'
const XP_COLOR = '#5CE27A'
const JOURNAL_COLOR = '#4DA6FF'

/** ISO date shifted by whole days (calendar arithmetic only, for labelling the comparison period). */
function shiftIso(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Ata's wording: the change versus the period right before this one, same length (analytics.py prev_end = start − 1). */
function Delta({ n }: { n: number }) {
  if (n === 0) return <span className="text-lq-label">sama seperti periode lalu</span>
  return <span className={n > 0 ? 'font-semibold text-pixel-green' : 'text-lq-body'}>{n > 0 ? '▲' : '▼'} {fmt(Math.abs(n))} vs periode lalu</span>
}

/** Ata's KPI tile, Mk42 skin: metric-colour stripe on top, big Inter number. */
function Kpi({ label, value, color, delta, note }: { label: string; value: string; color: string; delta?: number; note?: string }) {
  return (
    <div className="relative min-w-0 overflow-hidden border-2 border-pixel-border bg-pixel-panel px-4 pb-3 pt-4 shadow-lq-sm">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
      <p className="font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">{label}</p>
      <p className="mt-1 font-body text-[28px] font-extrabold leading-none tabular-nums" style={{ color }}>{value}</p>
      <p className="mt-1.5 font-body text-xs leading-snug">{delta !== undefined ? <Delta n={delta} /> : <span className="text-lq-label">{note}</span>}</p>
    </div>
  )
}

/** Thin labelled share bar; the label stays in text colour, the category colour rides on the glyph and the fill. */
function ShareBar({ glyph, color, label, right, pct }: { glyph: string; color: string; label: string; right: string; pct: number }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-2 font-body text-[13px]">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-white"><span aria-hidden="true" style={{ color }}>{glyph}</span>{label}</span>
        <span className="flex-none tabular-nums text-lq-meta">{right}</span>
      </div>
      <div aria-hidden="true" className="mt-1 h-2 border border-lq-line bg-lq-track">
        <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
      </div>
    </li>
  )
}

export function ProgressDashboard() {
  const [range, setRange] = useState<Range>('week')
  const a = useAsync<Analytics>(() => gameApi.analytics(range))
  useEffect(() => { void a.reload() }, [range]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = a.data
  const span = RANGES.find(([r]) => r === range)?.[1] ?? ''
  const prevPeriod = d ? `${fmtDate(shiftIso(d.start, -d.days))} – ${fmtDate(shiftIso(d.start, -1))}` : ''
  const FACT = 'whitespace-nowrap'

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <Kicker>Karier · Rekap</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Rekap Perkembangan</h1>
        <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Dihitung dari catatan nyata quest, jurnal, dan boss-mu — tidak ada angka yang diperkirakan.</p>
      </header>

      {/* Range filter: one row above everything it scopes */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Rentang waktu" className="flex flex-wrap gap-2">
          {RANGES.map(([r, label]) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}
              className={cn('min-h-11 min-[1000px]:min-h-10 border-2 px-3.5 py-2 font-body text-sm font-bold',
                range === r ? 'border-pixel-gold-dark bg-pixel-gold text-pixel-bg shadow-lq-btn-sm' : 'border-lq-alt-line bg-lq-alt text-[#EDF1F7] shadow-lq-btn-alt-sm hover:border-lq-line')}>
              {label}
            </button>
          ))}
        </div>
        {d && (
          <p className="font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">
            ▸ {fmtDate(d.start)} – {fmtDate(d.end, { day: 'numeric', month: 'short', year: 'numeric' })} · {d.days} hari terakhir
          </p>
        )}
      </div>

      {a.error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{a.error}</p>}
      {a.loading && !d && <p role="status" className="font-body text-sm text-lq-label">Memuat rekap…</p>}

      {d && (
        <div aria-busy={a.loading} className={cn('space-y-6 motion-safe:transition-opacity', a.loading && 'opacity-60')}>
          {!d.has_data && (
            <p role="status" className="border-2 border-dashed border-pixel-border px-4 py-4 font-body text-sm leading-relaxed text-lq-body">
              Belum ada quest selesai di periode ini. Grafik akan terisi setelah kamu mengklaim quest pertamamu.
            </p>
          )}

          {/* Summary (Ata's 4 tiles): 2 per row on phones, 4 in a row from md */}
          <section aria-label={`Ringkasan ${span} terakhir`} className="space-y-3">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Quest selesai" value={fmt(d.totals.quests)} color={QUEST_COLOR} delta={d.delta.quests} />
              <Kpi label="XP dari quest" value={fmt(d.totals.xp)} color={XP_COLOR} delta={d.delta.xp} />
              <Kpi label="Hari aktif" value={`${d.totals.active_days}/${d.days}`} color={XP_COLOR} delta={d.delta.active_days} />
              <Kpi label="Capaian target" value={`${Math.round(d.totals.target_adherence * 100)}%`} color="#EDF1F7" note={`dari target ${d.totals.daily_target} quest/hari`} />
            </div>
            <p className="font-body text-xs leading-relaxed text-lq-body">
              <b className="font-semibold text-lq-meta">Periode lalu</b> = {prevPeriod}: {fmt(d.previous.quests)} quest · {fmt(d.previous.xp)} XP · {d.previous.active_days} hari aktif.
              {' '}Capaian target = rata-rata porsi target harian yang tercapai.
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-pixel-border pt-3 font-body text-[13px] text-lq-body">
              <span className={FACT}>Gold dari quest <b className="tabular-nums text-pixel-gold">◆ {fmt(d.totals.gold)}</b></span>
              <span className={FACT}>Hari dengan jurnal <b className="tabular-nums text-pixel-blue">{d.totals.journal_days}/{d.days}</b></span>
              <span className={FACT}>Level <b className="tabular-nums text-pixel-gold">{d.level.level}</b> <span className="text-lq-label">({fmt(d.level.xp_into_level)}/{fmt(d.level.xp_for_next)} XP)</span></span>
              <span className={FACT}>Streak <b className="tabular-nums text-[#FF8B8B]">{d.streak.current} hari</b> <span className="text-lq-label">(rekor {d.streak.longest})</span></span>
              <span className={FACT}>Boss tumbang <b className="tabular-nums text-[#FF8B8B]">{d.bosses.defeated}/{d.bosses.fought}</b></span>
            </p>
          </section>

          <GamePanel as="section" padding="lg" aria-labelledby="rk-chart-quest" className="space-y-3">
            <SectionTitle id="rk-chart-quest">⚔ Quest per hari</SectionTitle>
            <StatsChart
              kind="bar" integer color={QUEST_COLOR} markerColor={JOURNAL_COLOR}
              points={d.series.map((s) => ({ date: s.date, value: s.quests, marker: s.journal }))}
              label={`Quest per hari, ${fmtDate(d.start)} sampai ${fmtDate(d.end)}: total ${fmt(d.totals.quests)} quest.`}
              rows={(i) => {
                const s = d.series[i]
                return [
                  { value: fmt(s.quests), label: 'quest', color: QUEST_COLOR },
                  { value: fmt(s.xp), label: 'XP' },
                  { value: `◆ ${fmt(s.gold)}`, label: 'gold' },
                  { value: s.journal ? 'Ada' : 'Tidak ada', label: 'catatan jurnal', color: s.journal ? JOURNAL_COLOR : undefined },
                ]
              }}
            />
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-xs text-lq-body">
              <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-t-sm" style={{ background: QUEST_COLOR }} />quest selesai</span>
              <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-[3px] w-2.5" style={{ background: JOURNAL_COLOR }} />ada catatan jurnal</span>
              <span className="text-lq-label">Arahkan kursor atau ketuk batang untuk melihat angkanya.</span>
            </p>
          </GamePanel>

          <GamePanel as="section" padding="lg" aria-labelledby="rk-chart-xp" className="space-y-3">
            <SectionTitle id="rk-chart-xp">✦ XP kumulatif</SectionTitle>
            <StatsChart
              kind="line" unit="XP" color={XP_COLOR} height={180}
              points={d.series.map((s) => ({ date: s.date, value: s.cumulative_xp }))}
              label={`XP kumulatif dari quest: ${fmt(d.totals.xp)} XP dalam periode ini.`}
              rows={(i) => {
                const s = d.series[i]
                return [
                  { value: fmt(s.cumulative_xp), label: 'XP kumulatif', color: XP_COLOR },
                  { value: `+${fmt(s.xp)}`, label: 'XP hari itu' },
                ]
              }}
            />
            <p className="font-body text-xs text-lq-label">Dihitung dari awal periode, hanya XP dari quest.</p>
          </GamePanel>

          {/* Table view of both charts for screen readers. Wrapped in a div: a table ignores width:1px and would stick out */}
          <div className="sr-only">
            <table>
              <caption>Data quest per hari</caption>
              <thead><tr><th>Tanggal</th><th>Quest</th><th>XP</th><th>XP kumulatif</th><th>Jurnal</th></tr></thead>
              <tbody>{d.series.map((s) => <tr key={s.date}><td>{s.date}</td><td>{s.quests}</td><td>{s.xp}</td><td>{s.cumulative_xp}</td><td>{s.journal ? 'ya' : 'tidak'}</td></tr>)}</tbody>
            </table>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <GamePanel as="section" padding="lg" aria-labelledby="rk-cat" className="space-y-3">
              <SectionTitle id="rk-cat">◆ Sebaran kategori</SectionTitle>
              {d.categories.length === 0 ? <p className="font-body text-sm text-lq-body">Belum ada quest selesai di periode ini.</p> : (
                <ul className="space-y-3">
                  {d.categories.map((c) => (
                    <ShareBar key={c.category} glyph={CATEGORY_META[c.category].glyph} color={CATEGORY_META[c.category].color}
                      label={c.label} right={`${c.count} quest · ${Math.round(c.share * 100)}%`} pct={c.share * 100} />
                  ))}
                </ul>
              )}
            </GamePanel>
            <GamePanel as="section" padding="lg" aria-labelledby="rk-attr" className="space-y-3">
              <SectionTitle id="rk-attr">▲ Atribut · saat ini</SectionTitle>
              <ul className="space-y-3">
                {d.attributes.map((c) => (
                  <ShareBar key={c.key} glyph={CATEGORY_META[c.key].glyph} color={CATEGORY_META[c.key].color}
                    label={c.label} right={`${c.value}/100`} pct={c.value} />
                ))}
              </ul>
            </GamePanel>
          </div>

          <GamePanel as="section" padding="none" aria-label="Perbandingan mingguan">
            <details className="group">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-2 px-4 py-3 font-body text-[15px] font-semibold text-white sm:px-[22px] [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="text-pixel-gold transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
                Perbandingan mingguan · {d.weekly.length} minggu
              </summary>
              <div className="overflow-x-auto border-t-2 border-pixel-border px-4 py-3 sm:px-[22px]">
                <table className="w-full font-body text-sm tabular-nums">
                  <thead>
                    <tr className="text-left text-xs font-bold uppercase tracking-[1.2px] text-lq-label">
                      <th className="py-2 pr-3 font-bold">Minggu mulai</th><th className="py-2 pr-3 text-right font-bold">Quest</th>
                      <th className="py-2 pr-3 text-right font-bold">XP</th><th className="py-2 text-right font-bold">Hari aktif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.weekly.map((w) => (
                      <tr key={w.week_start} className="border-t border-pixel-border text-lq-body">
                        <td className="py-2.5 pr-3 font-semibold text-white">{fmtDate(w.week_start)}</td>
                        <td className="py-2.5 pr-3 text-right">{w.quests}</td>
                        <td className="py-2.5 pr-3 text-right">{fmt(w.xp)}</td>
                        <td className="py-2.5 text-right">{w.active_days}/7</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </GamePanel>
        </div>
      )}
    </div>
  )
}
