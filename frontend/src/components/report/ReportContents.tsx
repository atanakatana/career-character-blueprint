'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { GameIcon } from '@/components/game/ui'

export interface ContentsItem { id: string; num?: string; title: string }

/** The section being read: the last one whose top has passed 30% of the window (the last one at the page end). */
function useCurrentSection(items: ContentsItem[]): string {
  const [current, setCurrent] = useState(items[0].id)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      const passed = items.filter((i) => (document.getElementById(i.id)?.getBoundingClientRect().top ?? Infinity) <= window.innerHeight * 0.3)
      setCurrent((atEnd ? items[items.length - 1] : passed[passed.length - 1] ?? items[0]).id)
    }
    const onScroll = () => { frame ||= requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [items])
  return current
}

function Links({ items, current, onPick }: { items: ContentsItem[]; current: string; onPick?: () => void }) {
  return (
    <ol className="space-y-0.5">
      {items.map((i) => (
        <li key={i.id}>
          <a href={`#${i.id}`} onClick={onPick} aria-current={i.id === current ? 'location' : undefined}
            className={cn('flex min-h-touch items-center gap-2.5 border-l-4 px-3 py-1.5 font-body text-sm font-semibold no-underline lg:min-h-touch-sm',
              i.id === current ? 'border-pixel-gold bg-pixel-panel text-white' : 'border-transparent text-lq-nav hover:bg-pixel-panel hover:text-white')}>
            <span className={cn('w-6 flex-none text-xs font-bold', i.id === current ? 'text-pixel-gold' : 'text-lq-label')} aria-hidden="true">{i.num ?? '★'}</span>
            {i.title}
          </a>
        </li>
      ))}
    </ol>
  )
}

/** Table of contents: a sticky side column from `lg`, a sticky bar that opens a list below it. */
export function ReportContents({ items, className }: { items: ContentsItem[]; className?: string }) {
  const current = useCurrentSection(items)
  const [open, setOpen] = useState(false)
  const now = items.find((i) => i.id === current) ?? items[0]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <nav aria-label="Report contents" className={cn('sticky top-0 z-nav lg:top-6 lg:z-auto lg:self-start', className)}>
      <div className="hidden lg:block">
        <p className="mb-2 px-3 font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold">Contents</p>
        <Links items={items} current={current} />
      </div>

      <div className="relative -mx-4 border-b-2 border-pixel-border bg-lq-side sm:-mx-6 lg:hidden">
        <button type="button" aria-expanded={open} aria-controls="report-contents-list" onClick={() => setOpen((o) => !o)}
          className="flex min-h-[48px] w-full items-center gap-2.5 px-4 text-left font-body text-sm font-semibold text-white sm:px-6">
          <GameIcon name="menu" className="text-pixel-gold" />
          <span className="sr-only">Contents, now reading: </span>
          <span className="min-w-0 flex-1 truncate">{now.num && <span className="mr-1.5 text-pixel-gold">{now.num}</span>}{now.title}</span>
          <span aria-hidden="true" className="text-lq-meta">{open ? '▴' : '▾'}</span>
        </button>
        <div id="report-contents-list" hidden={!open}
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-48px)] overflow-y-auto border-b-2 border-pixel-border bg-lq-side px-1 pb-3 shadow-pixel sm:px-3">
          <Links items={items} current={current} onPick={() => setOpen(false)} />
        </div>
      </div>
    </nav>
  )
}
