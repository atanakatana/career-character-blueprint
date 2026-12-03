'use client'

import { useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelButton } from '@/components/ui/PixelButton'
import { PixelInput } from '@/components/ui/PixelInput'
import { PixelSelect } from '@/components/ui/PixelSelect'
import { useGame } from './GameProvider'
import { PageHeader } from './PageHeader'
import { useConfirm } from './ConfirmDialog'
import { gameApi } from '@/lib/game/api'
import { useAsync } from '@/lib/game/useAsync'
import { JOB_STATUS_META, fmtDate } from '@/lib/game/ui'
import type { JobStatus, JobsView } from '@/lib/game/types'
import { PixelLoader } from '@/components/ui/PixelLoader'

const ORDER: JobStatus[] = ['applied', 'interview', 'offer', 'rejected']

export function JobHunt() {
  const { setState, toast } = useGame()
  const { confirm, dialog } = useConfirm()
  const jobs = useAsync<JobsView>(() => gameApi.jobs())
  const [open, setOpen] = useState(false)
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
  return (
    <div className="space-y-5">
      <PageHeader icon="jobs" kicker="Karier" title="Job Hunt" subtitle="Catat tiap lamaran. XP kecil diberikan sekali per tahap (maks 3 hadiah lamaran per hari).">
        <PixelButton variant="primary" size="sm" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Tutup' : '+ Lamaran Baru'}</PixelButton>
      </PageHeader>

      {d && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3" role="group" aria-label="Ringkasan pipeline">
          {ORDER.map((s) => (
            <div key={s} className="pixel-panel-subtle p-3 border-t-4" style={{ borderTopColor: JOB_STATUS_META[s].color }}>
              <p className="font-body font-semibold text-label" style={{ color: JOB_STATUS_META[s].color }}>{JOB_STATUS_META[s].label.toUpperCase()}</p>
              <p className="font-press text-xl text-pixel-text">{d.counts[s] ?? 0}</p>
            </div>
          ))}
        </div>
      )}

      {open && (
        <PixelPanel padding="md">
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
            <PixelInput label="Perusahaan" value={f.company} maxLength={120} required onChange={(e) => setF({ ...f, company: e.target.value })} />
            <PixelInput label="Posisi" value={f.role} maxLength={150} required onChange={(e) => setF({ ...f, role: e.target.value })} />
            <PixelInput label="Link lowongan (opsional)" type="url" value={f.jd_url} placeholder="https://…" onChange={(e) => setF({ ...f, jd_url: e.target.value })} />
            <PixelInput label="Link CV / dokumen (opsional)" type="url" value={f.doc_url} placeholder="https://…" onChange={(e) => setF({ ...f, doc_url: e.target.value })} />
            <div className="sm:col-span-2"><PixelInput label="Catatan (opsional)" value={f.notes} maxLength={2000} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
            <div className="sm:col-span-2"><PixelButton type="submit" size="sm" variant="primary" disabled={busy || !f.company.trim() || !f.role.trim()}>{busy ? 'Menyimpan…' : 'Simpan Lamaran'}</PixelButton></div>
          </form>
        </PixelPanel>
      )}
      {msg && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{msg}</p>}
      {jobs.error && <p role="alert" className="font-body font-semibold text-label text-pixel-error">{jobs.error}</p>}
      {jobs.loading && !d && <PixelLoader label="Memuat…" />}
      {d && d.jobs.length === 0 && <PixelPanel padding="md"><p className="font-body text-sm text-pixel-muted">Belum ada lamaran. Melamar itu sendiri adalah quest — catat yang pertama.</p></PixelPanel>}

      <ul className="space-y-3">
        {(d?.jobs ?? []).map((j) => (
          <li key={j.id} className="relative pixel-panel-subtle p-4 pl-5 space-y-2 overflow-hidden"><span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: JOB_STATUS_META[j.status].color }} />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-pixel text-base text-pixel-text">{j.company}</p>
                <p className="font-body text-sm text-pixel-muted">{j.role} · dilamar {fmtDate(j.applied_on)}</p>
              </div>
              <div className="w-40">
                <PixelSelect label="Status" value={j.status} onChange={(e) => setStatus(j.id, e.target.value as JobStatus)}
                  options={ORDER.map((s) => ({ value: s, label: JOB_STATUS_META[s].label }))} />
              </div>
            </div>
            {j.needs_follow_up && <p className="font-body text-sm text-pixel-gold">⏰ Lebih dari seminggu tanpa kabar — pertimbangkan mengirim pesan tindak lanjut singkat.</p>}
            <div className="flex flex-wrap items-center gap-3">
              {j.jd_url && <a className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-blue underline" href={j.jd_url} target="_blank" rel="noopener noreferrer">Lowongan ↗</a>}
              {j.doc_url && <a className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-blue underline" href={j.doc_url} target="_blank" rel="noopener noreferrer">CV ↗</a>}
              <PixelButton size="sm" variant="ghost" onClick={() => del(j.id, j.company)}>Hapus</PixelButton>
            </div>
            {j.notes && <p className="font-body text-sm text-pixel-muted whitespace-pre-wrap">{j.notes}</p>}
            <details>
              <summary className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch font-body font-semibold text-label text-pixel-muted cursor-pointer">Riwayat status</summary>
              <ol className="mt-1 space-y-0.5">{j.history.map((h, i) => <li key={i} className="font-body text-xs text-pixel-muted">{JOB_STATUS_META[h.status]?.label ?? h.status} · {fmtDate(h.at, { day: 'numeric', month: 'short', year: 'numeric' })}</li>)}</ol>
            </details>
          </li>
        ))}
      </ul>
      {dialog}
    </div>
  )
}
