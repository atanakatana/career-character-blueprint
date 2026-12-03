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
 * Rekap Perkembangan: Mk42 look (legacy-base.html renderRekap: .rk-blok panels of "LABEL ……… value" rows),
 * filled with Ata's analytics (GET /analytics, 7/30/90 days). Ata's charts stay, now with axes and a tooltip.
 * Not carried over from Mk42: the month picker and "Level 3 → 5" (Mk42 stores a monthly snapshot in the browser;
 * the server has none), the Kalender / Keuangan blocks (not in this endpoint / no such feature) and the copy/CSV
 * buttons. Every figure is shown as the server sends it; the only browser arithmetic is percentages for display.
 */
type Range = Analytics['range']
const RANGES: [Range, string][] = [['week', '7 hari'], ['month', '30 hari'], ['quarter', '90 hari']]
const TONE = { gold: 'text-pixel-gold', green: 'text-pixel-green', blue: 'text-pixel-blue', red: 'text-[#FF8B8B]', white: 'text-white' }
const QUEST_COLOR = '#F5C542'
const XP_COLOR = '#5CE27A'
const JOURNAL_COLOR = '#4DA6FF'

/** One Mk42 .rk-row: small caps label, big value, optional note on its own line. */
function Row({ label, value, tone = 'white', note }: { label: string; value: React.ReactNode; tone?: keyof typeof TONE; note?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-dashed border-pixel-border py-2.5 last:border-0">
      <dt className="min-w-[12ch] flex-1 font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">{label}</dt>
      <dd className={cn('font-body text-xl font-extrabold leading-tight tabular-nums', TONE[tone])}>{value}</dd>
      {note && <dd className="basis-full font-body text-xs leading-relaxed text-lq-body">{note}</dd>}
    </div>
  )
}

/** ISO date shifted by whole days (calendar arithmetic only, for labelling the comparison period). */
function shiftIso(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/**
 * Change versus the period right before this one, same length (analytics.py: prev_end = start − 1 day).
 * `prev` is the server's previous-period figure; the dates only name that period.
 */
function Delta({ n, prev, period }: { n: number; prev: string; period: string }) {
  if (n === 0) return <>sama seperti {period} ({prev})</>
  return <span className={n > 0 ? 'font-semibold text-pixel-green' : undefined}>{n > 0 ? '▲' : '▼'} {fmt(Math.abs(n))} vs {period} ({prev})</span>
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

          {/* Mk42 .rk-grid: two blocks side by side on desktop */}
          <div className="grid gap-4 md:grid-cols-2">
            <GamePanel as="section" padding="lg" aria-labelledby="rk-quest" className="space-y-2">
              <SectionTitle id="rk-quest">⚔ Quest · {span} terakhir</SectionTitle>
              <dl>
                <Row label="Quest selesai" value={fmt(d.totals.quests)} tone="gold" note={<Delta n={d.delta.quests} prev={`${fmt(d.previous.quests)} quest`} period={prevPeriod} />} />
                <Row label="XP dari quest" value={fmt(d.totals.xp)} tone="green" note={<Delta n={d.delta.xp} prev={`${fmt(d.previous.xp)} XP`} period={prevPeriod} />} />
                <Row label="Gold dari quest" value={<>◆ {fmt(d.totals.gold)}</>} tone="gold" note={<Delta n={d.delta.gold} prev={`◆ ${fmt(d.previous.gold)}`} period={prevPeriod} />} />
                <Row label="Hari aktif" value={`${d.totals.active_days} dari ${d.days}`} tone="green" note={<Delta n={d.delta.active_days} prev={`${d.previous.active_days} hari`} period={prevPeriod} />} />
                <Row label="Hari dengan jurnal" value={`${d.totals.journal_days} dari ${d.days}`} tone="blue" />
                <Row label="Capaian target" value={`${Math.round(d.totals.target_adherence * 100)}%`} tone="white"
                  note={`Rata-rata porsi target harian (${d.totals.daily_target} quest/hari) yang tercapai.`} />
              </dl>
            </GamePanel>

            <GamePanel as="section" padding="lg" aria-labelledby="rk-char" className="space-y-2">
              <SectionTitle id="rk-char">● Karakter · saat ini</SectionTitle>
              <dl>
                <Row label="Level" value={d.level.level} tone="gold" note={`${fmt(d.level.xp_into_level)} / ${fmt(d.level.xp_for_next)} XP menuju level berikutnya`} />
                <Row label="Streak saat ini" value={`${d.streak.current} hari`} tone="red" />
                <Row label="Rekor streak" value={`${d.streak.longest} hari`} tone="red" />
                <Row label="Boss tumbang" value={`${d.bosses.defeated} dari ${d.bosses.fought}`} tone="red" note="Sepanjang waktu, termasuk boss minggu ini." />
              </dl>
            </GamePanel>
          </div>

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
