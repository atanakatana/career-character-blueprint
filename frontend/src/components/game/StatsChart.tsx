'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { fmt, fmtDate } from '@/lib/game/ui'

/*
 * Day-by-day chart for Rekap Perkembangan, drawn in real pixels (not a scaled viewBox) so axis text stays 12px
 * on phones. Display only: every value comes from the server's analytics series.
 *  - y axis with round ticks, x axis with dates (today is always labelled)
 *  - bar: one column per day (≤24px, 4px rounded top); line: 2px line + 10% wash + end dot and end value
 *  - hover / tap / keyboard (← → Home End, Esc) shows one tooltip with the date and every value of that day
 */

export interface ChartPoint { date: string; value: number; marker?: boolean }
export interface TooltipRow { label: string; value: string; color?: string }

interface StatsChartProps {
  kind: 'bar' | 'line'
  points: ChartPoint[]
  color: string
  /** Accessible summary of the whole chart. */
  label: string
  /** Rows shown in the tooltip for point i (value first, then the series name). */
  rows: (i: number) => TooltipRow[]
  /** Text after the end value of a line chart, e.g. "XP". */
  unit?: string
  integer?: boolean
  height?: number
  markerColor?: string
}

const M = { top: 14, right: 14, bottom: 30, left: 44 }
const GRID = '#243149'
const AXIS = '#3A4A63'
const SURFACE = '#1C2434' // pixel-panel, the GamePanel fill: the ring that keeps dots legible over the line

const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 })
const tick = (n: number) => (n >= 10000 ? compact.format(n) : fmt(n))

/** 0 … top in 3–5 round steps (1/2/5 × 10^k); whole numbers when the data is a count. */
function niceTicks(max: number, integer: boolean): number[] {
  if (max <= 0) return [0, 1]
  const raw = max / 4
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  let step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow
  if (integer) step = Math.max(1, Math.round(step))
  const top = Math.ceil(max / step) * step
  const out: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) out.push(Math.round(v * 1000) / 1000)
  return out
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Column with a 4px rounded data end and a square baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

export function StatsChart({ kind, points, color, label, rows, unit = '', integer = false, height = 190, markerColor = '#4DA6FF' }: StatsChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const readoutId = useId()
  const n = points.length

  // A new range is a new series: drop a stale index.
  useEffect(() => { setActive(null) }, [n])

  const plotW = Math.max(0, width - M.left - M.right)
  const plotH = height - M.top - M.bottom
  const max = Math.max(0, ...points.map((p) => p.value))
  const ticks = niceTicks(max, integer)
  const top = ticks[ticks.length - 1]
  const y = (v: number) => M.top + plotH - (plotH * v) / top
  const band = n ? plotW / n : 0
  // Bars sit in the middle of their day band; line points sit on the band centres too, so both charts share one x.
  const cx = (i: number) => M.left + band * i + band / 2
  const barW = Math.min(24, Math.max(1, band * 0.72))

  // Date labels: as many as fit (≈56px each), counted back from today so today is always labelled.
  const short = n <= 7
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / (short ? 48 : 58)))))
  const xLabel = (iso: string) => fmtDate(iso, short ? { weekday: 'short', day: 'numeric' } : { day: 'numeric', month: 'short' })

  const indexAt = (clientX: number, el: Element) => {
    const x = clientX - el.getBoundingClientRect().left - M.left
    return Math.max(0, Math.min(n - 1, Math.floor(x / Math.max(1, band))))
  }
  const onKey = (e: React.KeyboardEvent) => {
    const cur = active ?? n - 1
    const next = e.key === 'ArrowLeft' ? cur - 1 : e.key === 'ArrowRight' ? cur + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
    if (e.key === 'Escape') { setActive(null); return }
    if (next === null) return
    e.preventDefault()
    setActive(Math.max(0, Math.min(n - 1, next)))
  }

  const linePts = points.map((p, i) => `${cx(i)},${y(p.value)}`).join(' ')
  const last = points[n - 1]
  const a = active !== null ? points[active] : null
  const aRows = active !== null ? rows(active) : []
  const aX = active !== null ? cx(active) : 0
  const aY = a ? y(a.value) : 0
  const tipBelow = aY < M.top + 64
  const readout = a ? `${fmtDate(a.date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${aRows.map((r) => `${r.value} ${r.label}`).join(', ')}` : ''

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label={`${label} Tekan panah kiri atau kanan untuk membaca per hari.`}
      aria-describedby={readoutId}
      onKeyDown={onKey}
      // Keyboard focus starts on today; a tap already picked its day in pointerdown, so keep that one.
      onFocus={() => { if (n) setActive((cur) => cur ?? n - 1) }}
      onBlur={() => setActive(null)}
      onPointerDown={(e) => { if (n) setActive(indexAt(e.clientX, e.currentTarget)) }}
      onPointerMove={(e) => { if (n && (e.pointerType === 'mouse' || e.buttons)) setActive(indexAt(e.clientX, e.currentTarget)) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }}
      className="relative cursor-crosshair select-none outline-none focus-visible:ring-2 focus-visible:ring-pixel-gold focus-visible:ring-offset-2 focus-visible:ring-offset-pixel-panel"
      style={{ height }}
    >
      {width > 0 && n > 0 && (
        <svg width={width} height={height} aria-hidden="true" className="block overflow-visible font-body">
          {/* recessive grid + y ticks */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + plotW} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} shapeRendering="crispEdges" />
              <text x={M.left - 8} y={y(t)} dy="0.35em" textAnchor="end" fontSize={12} fill="#7F8BA0" style={{ fontVariantNumeric: 'tabular-nums' }}>{tick(t)}</text>
            </g>
          ))}

          {/* hovered day band */}
          {active !== null && <rect x={M.left + band * active} y={M.top} width={band} height={plotH} fill="#ffffff" opacity={0.05} />}

          {kind === 'bar' && points.map((p, i) => {
            const h = (plotH * p.value) / top
            const on = i === active
            return (
              <g key={p.date}>
                {p.value > 0 && <path d={barPath(cx(i) - barW / 2, y(p.value), barW, h)} fill={color} opacity={active === null || on ? 1 : 0.55} />}
                {p.marker && <rect x={cx(i) - Math.min(barW, 10) / 2} y={M.top + plotH + 3} width={Math.min(barW, 10)} height={3} fill={markerColor} />}
              </g>
            )
          })}

          {kind === 'line' && (
            <>
              <polygon points={`${cx(0)},${y(0)} ${linePts} ${cx(n - 1)},${y(0)}`} fill={color} opacity={0.1} />
              <polyline points={linePts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {active === null && (
                <>
                  <circle cx={cx(n - 1)} cy={y(last.value)} r={4} fill={color} stroke={SURFACE} strokeWidth={2} />
                  <text x={cx(n - 1) - 8} y={y(last.value) - 10} textAnchor="end" fontSize={12} fontWeight={700} fill="#EDF1F7" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmt(last.value)}{unit && ` ${unit}`}
                  </text>
                </>
              )}
              {a && (
                <>
                  <line x1={aX} x2={aX} y1={M.top} y2={M.top + plotH} stroke="#C4D0DF" strokeWidth={1} opacity={0.5} shapeRendering="crispEdges" />
                  <circle cx={aX} cy={aY} r={5} fill={color} stroke={SURFACE} strokeWidth={2} />
                </>
              )}
            </>
          )}

          {/* x axis dates */}
          {points.map((p, i) => ((n - 1 - i) % every === 0) && (
            <text key={p.date} x={cx(i)} y={height - 8} textAnchor={i === n - 1 && n > 7 ? 'end' : 'middle'} fontSize={12}
              fill={i === n - 1 ? '#C4D0DF' : '#7F8BA0'} fontWeight={i === n - 1 ? 700 : 400}>
              {xLabel(p.date)}
            </text>
          ))}
        </svg>
      )}

      {a && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 w-max max-w-[200px] border-2 border-lq-line bg-[#0B111C] px-3 py-2 shadow-lq-sm"
          style={{
            left: Math.max(4, Math.min(width - 4, aX)),
            top: tipBelow ? aY + 12 : aY - 12,
            transform: `translate(${aX < 100 ? '0' : aX > width - 100 ? '-100%' : '-50%'}, ${tipBelow ? '0' : '-100%'})`,
          }}
        >
          <p className="font-body text-xs text-lq-label">{fmtDate(a.date, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
          {aRows.map((r) => (
            <p key={r.label} className="mt-0.5 flex items-center gap-2 font-body text-xs text-lq-body">
              {r.color && <span aria-hidden="true" className="h-0.5 w-3 flex-none" style={{ background: r.color }} />}
              <b className="text-[15px] font-extrabold tabular-nums text-white">{r.value}</b> {r.label}
            </p>
          ))}
        </div>
      )}
      <p id={readoutId} aria-live="polite" className="sr-only">{readout}</p>
    </div>
  )
}
