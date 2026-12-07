'use client'

import { useEffect, useRef, useState } from 'react'
import { useGame } from './GameProvider'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { JOB_STATUS_META, fmt, fmtDate } from '@/lib/game/ui'
import { cn } from '@/lib/utils'
import type { JobStatus, JobsView } from '@/lib/game/types'
import { GameButton, GameInput, GamePanel, Kicker, SectionTitle, gameButtonVariants } from './ui'
import { useConfirm } from './ConfirmDialog'

/*
 * Tracker Lamaran in the Mk42 layout (legacy-base.html renderJobHunt): status funnel, a gold "follow up" banner,
 * then one "Daftar lamaran" panel with the add form and one row per application (initials tile, company/role,
 * date, links, status). Ata's pieces stay: status is a select (Mk42 cycles a badge), notes, status history, and
 * the XP per stage comes from the server (`rewards`). Create / update / delete calls are unchanged.
 */
const ORDER: JobStatus[] = ['applied', 'interview', 'offer', 'rejected']
const linkButton = cn(gameButtonVariants({ variant: 'ghost', size: 'sm' }), 'no-underline')

const initials = (company: string) => (company.trim().slice(0, 2) || '??').toUpperCase()

export function JobHunt() {
  const { setState, toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const jobs = useAsync<JobsView>(() => gameApi.jobs())
  const [open, setOpen] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  // Opening the form from the button on top: bring the whole form to the top of the screen (phones would otherwise
  // only nudge the first field into view, leaving the rest under the tab bar), then focus its first field.
  useEffect(() => {
    const form = formRef.current
    if (!open || !form) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    form.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
    form.querySelector('input')?.focus({ preventScroll: true })
  }, [open])
  const [f, setF] = useState({ company: '', role: '', jd_url: '', doc_url: '', notes: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const apply = (r: JobsView & { state?: Parameters<typeof setState>[0] }) => {
    jobs.setData({ counts: r.counts, jobs: r.jobs, rewards: r.rewards })
    if (r.state) setState(r.state)
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('')
    try {
      const r = await gameApi.createJob({
        company: f.company.trim(), role: f.role.trim(),
        ...(f.jd_url.trim() && { jd_url: f.jd_url.trim() }), ...(f.doc_url.trim() && { doc_url: f.doc_url.trim() }), ...(f.notes.trim() && { notes: f.notes.trim() }),
      })
      apply(r); setF({ company: '', role: '', jd_url: '', doc_url: '', notes: '' }); setOpen(false); toast(`Lamaran ke ${f.company.trim()} dicatat`)
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal menyimpan.') }
    finally { setBusy(false) }
  }
  const setStatus = async (id: string, status: JobStatus) => {
    try { apply(await gameApi.updateJob(id, { status })); toast(`Status diubah ke ${JOB_STATUS_META[status].label}`) } catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal memperbarui.') }
  }
  const del = async (id: string, company: string) => {
    if (!(await confirm({ title: `Hapus lamaran ke ${company}?`, body: 'Riwayat status lamaran ini ikut terhapus.', confirmLabel: 'Hapus', danger: true }))) return
    try { jobs.setData(await gameApi.deleteJob(id)); toast('Lamaran dihapus') } catch (err) { setMsg(err instanceof Error ? err.message : 'Gagal menghapus.') }
  }

  const d = jobs.data
  const followUps = d ? d.jobs.filter((j) => j.needs_follow_up).length : 0
  const rewardText = d ? ORDER.filter((s) => d.rewards[s]).map((s) => `${JOB_STATUS_META[s].label} +${fmt(d.rewards[s])} XP`).join(' · ') : ''

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <Kicker>Karier · Lamaran</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Tracker Lamaran</h1>
        <p className="max-w-[60ch] font-body text-[15px] leading-relaxed text-lq-body">Catat tiap lamaran. XP kecil diberikan sekali per tahap (maks 3 hadiah lamaran per hari).</p>
        {/* The page's main action, big and on top as in Ata's sprint17 version. The form opens in the list below and
            its first field takes focus, so the browser scrolls to it (also on phones). */}
        <GameButton className="mt-4" variant={open ? 'ghost' : 'primary'} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="job-form">
          {open ? 'Tutup form' : '+ Lamaran Baru'}
        </GameButton>
      </header>

      {d && (
        <div className="space-y-2.5">
          {/* Status funnel: Ata's tiles (status-colour stripe on top, coloured label), same pattern as the Statistik KPIs */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4" role="group" aria-label="Ringkasan pipeline">
            {ORDER.map((s) => (
              <div key={s} className="relative min-w-0 overflow-hidden border-2 border-pixel-border bg-pixel-panel px-4 pb-3 pt-4 shadow-lq-sm">
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: JOB_STATUS_META[s].color }} />
                <p className="font-body text-xs font-bold uppercase tracking-[1.2px]" style={{ color: JOB_STATUS_META[s].color }}>{JOB_STATUS_META[s].label}</p>
                <p className="mt-1.5 font-body text-[30px] font-extrabold leading-none tabular-nums text-white">{d.counts[s] ?? 0}</p>
              </div>
            ))}
          </div>
          {rewardText && <p className="font-body text-xs leading-relaxed text-lq-label">Hadiah per tahap, sekali per lamaran: {rewardText}.</p>}
        </div>
      )}

      {followUps > 0 && (
        <GamePanel padding="md" role="note" className="border-l-4 border-l-pixel-gold">
          <p className="font-body text-[15px] font-bold text-pixel-gold">{followUps} lamaran belum ada kabar lebih dari seminggu.</p>
          <p className="mt-1 font-body text-[13px] leading-relaxed text-lq-body">▸ Kirim satu pesan singkat menanyakan perkembangan. Sopan, dan sering berhasil.</p>
        </GamePanel>
      )}

      {jobs.error && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{jobs.error}</p>}
      {jobs.loading && !d && <p role="status" className="font-body text-sm text-lq-label">Memuat lamaran…</p>}

      {d && (
        <GamePanel as="section" padding="lg" aria-labelledby="jobs-list" className="space-y-4">
          <SectionTitle id="jobs-list">▦ Daftar lamaran · {d.jobs.length}</SectionTitle>

          {open && (
            <form id="job-form" ref={formRef} onSubmit={add} className="scroll-mt-20 grid gap-3 border-2 border-pixel-border bg-lq-inner p-3.5 sm:grid-cols-2 sm:p-4">
              <GameInput label="Perusahaan" value={f.company} maxLength={120} required placeholder="mis. Gojek" onChange={(e) => setF({ ...f, company: e.target.value })} />
              <GameInput label="Posisi" value={f.role} maxLength={150} required placeholder="mis. Frontend Engineer" onChange={(e) => setF({ ...f, role: e.target.value })} />
              <GameInput label="Link lowongan (opsional)" type="url" value={f.jd_url} placeholder="https://…" onChange={(e) => setF({ ...f, jd_url: e.target.value })} />
              <GameInput label="Link CV / dokumen (opsional)" type="url" value={f.doc_url} placeholder="https://drive.google.com/…" onChange={(e) => setF({ ...f, doc_url: e.target.value })} />
              <div className="sm:col-span-2"><GameInput label="Catatan (opsional)" value={f.notes} maxLength={2000} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <GameButton type="submit" size="sm" disabled={busy || !f.company.trim() || !f.role.trim()}>{busy ? 'Menyimpan…' : 'Simpan lamaran'}</GameButton>
                <GameButton size="sm" variant="ghost" onClick={() => setOpen(false)}>Batal</GameButton>
              </div>
            </form>
          )}

          {msg && <p role="alert" className="font-body text-sm font-semibold text-pixel-error">{msg}</p>}

          {d.jobs.length === 0 && !open && (
            <p className="border-2 border-dashed border-pixel-border px-4 py-6 text-center font-body text-sm leading-relaxed text-lq-body">
              Belum ada lamaran. Melamar itu sendiri adalah quest — catat yang pertama lewat “+ Lamaran Baru” di atas.
            </p>
          )}

          {d.jobs.length > 0 && (
            <ul className="space-y-2.5">
              {d.jobs.map((j) => {
                const meta = JOB_STATUS_META[j.status]
                return (
                  <li key={j.id} className="space-y-2.5 border-2 border-l-4 border-pixel-border bg-lq-inner p-3.5" style={{ borderLeftColor: meta.color }}>
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                      <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center border-2 border-pixel-border bg-pixel-bg font-body text-sm font-extrabold text-white">
                        {initials(j.company)}
                      </span>
                      <div className="min-w-0">
                        <p className="break-words font-body text-[15px] font-bold leading-snug text-white">{j.company}</p>
                        <p className="break-words font-body text-[13px] leading-snug text-lq-body">{j.role} · dilamar {fmtDate(j.applied_on)}</p>
                      </div>
                      <div className="col-span-2 flex gap-2 sm:col-span-1">
                        <div className="relative min-w-0 flex-1">
                          <select value={j.status} onChange={(e) => setStatus(j.id, e.target.value as JobStatus)} aria-label={`Status lamaran ${j.company}`}
                            className="min-h-11 min-[1000px]:min-h-10 w-full cursor-pointer appearance-none border-2 bg-pixel-bg py-1.5 pl-3 pr-8 font-body text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-pixel-gold sm:w-40"
                            style={{ borderColor: meta.color }}>
                            {ORDER.map((s) => <option key={s} value={s}>{JOB_STATUS_META[s].label}</option>)}
                          </select>
                          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5"
                            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-lq-meta"><path d="M3 6l5 5 5-5" /></svg>
                        </div>
                        <GameButton size="sm" variant="ghost" onClick={() => del(j.id, j.company)} aria-label={`Hapus lamaran ke ${j.company}`} title="Hapus" className="w-11 flex-none px-0 min-[1000px]:w-10">✕</GameButton>
                      </div>
                    </div>

                    {(j.needs_follow_up || j.doc_url || j.jd_url) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {j.needs_follow_up && (
                          <span className="border-2 border-pixel-gold-dark bg-pixel-gold px-2 py-0.5 font-body text-xs font-extrabold uppercase tracking-wide text-pixel-bg">
                            ⏰ Perlu follow up<span className="sr-only">: lebih dari seminggu tanpa kabar</span>
                          </span>
                        )}
                        {j.doc_url && <a className={linkButton} href={j.doc_url} target="_blank" rel="noopener noreferrer">▤ CV ↗</a>}
                        {j.jd_url && <a className={linkButton} href={j.jd_url} target="_blank" rel="noopener noreferrer">Lowongan ↗</a>}
                      </div>
                    )}

                    {j.notes && <p className="whitespace-pre-wrap break-words font-body text-[13px] leading-relaxed text-lq-body">{j.notes}</p>}

                    <details className="group">
                      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-body text-xs font-semibold text-lq-meta [&::-webkit-details-marker]:hidden">
                        <span aria-hidden="true" className="text-pixel-gold transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
                        Riwayat status · {j.history.length}
                      </summary>
                      <ol className="mt-1 space-y-1 border-l-2 border-pixel-border pl-3">
                        {j.history.map((h, i) => (
                          <li key={i} className="flex items-center gap-2 font-body text-xs text-lq-body">
                            <span aria-hidden="true" className="h-2 w-2 flex-none" style={{ background: JOB_STATUS_META[h.status]?.color ?? '#7F8BA0' }} />
                            <span className="font-semibold text-white">{JOB_STATUS_META[h.status]?.label ?? h.status}</span>
                            <span className="tabular-nums">{fmtDate(h.at, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </li>
                        ))}
                      </ol>
                    </details>
                  </li>
                )
              })}
            </ul>
          )}
        </GamePanel>
      )}
      {dialog}
    </div>
  )
}
