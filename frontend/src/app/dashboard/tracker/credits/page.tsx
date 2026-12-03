'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { GamePanel, Kicker, SectionTitle, gameButtonVariants } from '@/components/game/ui'

interface Credit { file: string; notes?: string; authors?: string[]; licenses?: string[]; urls?: string[] }

/*
 * Attribution required by the Liberated Pixel Cup (CC-BY-SA / GPL) licences of the character art, in the Mk42
 * layout (legacy-base.html renderKredit + the Mk38/Mk42 additions). Wording for the Mk42 assets follows Mk42's
 * own credits page (reluma-world.js, reluma-mk42.js, legacy-base.html "Expedition"); nothing here is guessed.
 */
const linkButton = cn(gameButtonVariants({ variant: 'ghost', size: 'sm' }), 'no-underline')

const OTHER: { title: string; text: string }[] = [
  { title: 'Logo lentera LifeQuest', text: 'Oleh ReLuma: aset proyek, pertama kali dipakai di prototipe Mk41. Mk42 hanya memotong tepi putihnya.' },
  { title: 'Sprite boss 96px (6) dan latar arena (6)', text: 'Dibuat dengan OpenAI imagegen untuk ReLuma, dari prototipe LifeQuest Reluma Mk42.' },
  { title: 'Ikon garis dan tata antarmuka', text: 'Dirancang sebagai SVG/CSS di prototipe LifeQuest Reluma Mk42.' },
  { title: 'Karakter hadap kanan & ikon zirah/sepatu/helm', text: 'Disusun dari lapisan LPC yang sama dengan di bawah; penulis dan lisensinya tercantum di daftar LPC.' },
  { title: 'Sprite boss lama dan companion', text: 'Dari koleksi aset Career Hub yang dipakai prototipe LifeQuest Reluma.' },
  { title: 'Font Pixelify Sans dan Inter', text: 'SIL Open Font License.' },
]

export default function CreditsPage() {
  const [credits, setCredits] = useState<Record<string, Credit[]> | null>(null)
  useEffect(() => { fetch('/game/lpc/credits.json').then((r) => r.json()).then(setCredits).catch(() => setCredits({})) }, [])

  const authors = Array.from(new Set(Object.values(credits ?? {}).flat().flatMap((c) => c.authors ?? []))).sort((a, b) => a.localeCompare(b))
  const entries = Object.entries(credits ?? {}).sort(([a], [b]) => a.localeCompare(b))
  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <Kicker>Bantuan · Kredit</Kicker>
        <h1 className="my-2 font-pixel text-[32px] font-semibold leading-tight text-white sm:text-[40px]">Kredit &amp; Lisensi Aset</h1>
      </header>

      <GamePanel variant="highlight" padding="lg" className="space-y-4">
        <p className="max-w-[70ch] font-body text-[15px] leading-relaxed text-lq-body">
          Sprite karakter, zirah, dan senjata berasal dari <b className="text-pixel-gold">Liberated Pixel Cup (LPC)</b> melalui Universal LPC Spritesheet Character Generator.
          Aset ini dapat dipakai dengan syarat mencantumkan penulis dan lisensinya — halaman ini memenuhi syarat itu.
        </p>
        <div>
          <p className="font-body text-xs font-bold uppercase tracking-[1.2px] text-lq-label">Sumber</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a className={linkButton} href="https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator" target="_blank" rel="noopener noreferrer">Repositori LPC ↗</a>
            <a className={linkButton} href="https://opengameart.org/content/lpc-collection" target="_blank" rel="noopener noreferrer">Koleksi LPC di OpenGameArt ↗</a>
          </div>
        </div>
      </GamePanel>

      <GamePanel as="section" padding="lg" aria-labelledby="cr-other" className="space-y-3">
        <SectionTitle id="cr-other">✦ Aset LifeQuest lainnya</SectionTitle>
        <dl className="grid gap-x-6 md:grid-cols-2">
          {OTHER.map((o) => (
            <div key={o.title} className="border-b border-dashed border-pixel-border py-2.5">
              <dt className="font-body text-sm font-bold text-white">{o.title}</dt>
              <dd className="mt-0.5 font-body text-[13px] leading-relaxed text-lq-body">{o.text}</dd>
            </div>
          ))}
        </dl>
      </GamePanel>

      <GamePanel as="section" padding="lg" aria-labelledby="cr-authors" className="space-y-3">
        <SectionTitle id="cr-authors">✎ Penulis aset LPC · {authors.length}</SectionTitle>
        {credits === null ? <p role="status" className="font-body text-sm text-lq-label">Memuat…</p>
          : <p className="break-words font-body text-sm leading-relaxed text-lq-body">{authors.join(', ')}</p>}
      </GamePanel>

      <GamePanel as="section" padding="lg" aria-labelledby="cr-assets" className="space-y-3">
        <SectionTitle id="cr-assets">▤ Lisensi per aset · {entries.length} item</SectionTitle>
        {/* Scrolls inside the panel like Mk42 (max 420px) so the page stays short; focusable for keyboard scrolling */}
        <div tabIndex={0} role="region" aria-labelledby="cr-assets"
          className="max-h-[420px] overflow-y-auto pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-pixel-gold">
          <ul>
            {entries.map(([k, list]) => {
              const lic = Array.from(new Set(list.flatMap((c) => c.licenses ?? [])))
              return (
                <li key={k} className="space-y-1 border-b border-pixel-border py-2.5 last:border-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 flex-1 break-words font-body text-sm font-bold text-white">{k}</span>
                    {lic.map((l) => <span key={l} className="border border-lq-line px-1.5 py-px font-body text-xs font-semibold text-lq-meta">{l}</span>)}
                  </div>
                  {list.map((c, i) => (
                    <p key={i} className="break-words font-body text-xs leading-relaxed text-lq-label">
                      {c.file}: {(c.authors ?? []).join(', ')} — {(c.licenses ?? []).join(', ')}
                    </p>
                  ))}
                </li>
              )
            })}
          </ul>
        </div>
      </GamePanel>
    </div>
  )
}
