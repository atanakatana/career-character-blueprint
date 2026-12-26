'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { GamePanel, Kicker, SectionTitle, gameButtonVariants } from '@/components/game/ui'

interface Credit { file: string; notes?: string; authors?: string[]; licenses?: string[]; urls?: string[] }

/*
 * Attribution required by the Liberated Pixel Cup (CC-BY-SA / GPL) licences of the character art, in the Mk42
 * layout (legacy-base.html renderKredit + the Mk38/Mk42 additions).
 *
 * "Aset LifeQuest lainnya" lists every non-LPC asset the tracker shows, with only what its source records:
 * Mk42's own credits page (reluma-world.js "Reluma World Mk38", reluma-mk42.js logo card), the provenance
 * files next to the assets (camp-hd-mk38.json, cast/README.md, bosses/README.md), and docs/GAMIFICATION.md §8.
 * Ata's camp files (public/game/world) were compared with Mk42's: cart.png is byte-identical, poro-sheet.png
 * pixel-identical, camp.webp (no longer shown) and poro-portrait.webp the same images re-compressed. camp-island.webp,
 * camp-board.png and camp-gate.png come from the Mk45 prototype; its code comments name the generators. Where no source is recorded
 * (arena backgrounds, Poro's cart, the older boss/companion/weapon art) the entry says so instead of guessing.
 */
const linkButton = cn(gameButtonVariants({ variant: 'ghost', size: 'sm' }), 'no-underline')

const OTHER: { title: string; text: string }[] = [
  { title: 'Logo lentera LifeQuest', text: 'Oleh ReLuma: aset proyek, pertama kali dipakai di prototipe Mk41. Dipakai di header situs dan di LifeQuest.' },
  { title: 'Enam boss mingguan (sprite 96px)', text: 'Karakter orisinal buatan OpenAI ImageGen untuk prototipe LifeQuest Reluma (Mk35), bukan komponen LPC.' },
  { title: 'Camp: Poro', text: 'Sprite dan potret Poro (Mk34): OpenAI ImageGen, dari prototipe LifeQuest Reluma. Poro bukan komponen LPC.' },
  { title: 'Camp: pulau, papan quest, dan gerbang boss', text: 'Dari prototipe LifeQuest Reluma Mk45. Menurut catatan di prototipe itu, gambar pulau dibuat dengan Gemini serta papan dan gerbang dengan ChatGPT; lisensinya belum tercatat di sini.' },
  { title: 'Latar arena boss dan gerobak Poro', text: 'Dari prototipe LifeQuest Reluma Mk42; sumber dan lisensi aslinya belum tercatat di prototipe itu.' },
  { title: 'Sprite boss lama, companion, dan ikon senjata', text: 'Dari prototipe LifeQuest Reluma; sumber dan lisensi aslinya belum tercatat di prototipe itu (lihat docs/GAMIFICATION.md).' },
  { title: 'Karakter hadap kanan & ikon zirah/sepatu/helm', text: 'Disusun dari lapisan LPC yang sama dengan di bawah; penulis dan lisensinya tercantum di daftar LPC.' },
  { title: 'Ikon garis dan tata antarmuka', text: 'Dirancang sebagai SVG/CSS di prototipe LifeQuest Reluma Mk42.' },
  { title: 'Font Pixelify Sans, Inter, dan Press Start 2P', text: 'SIL Open Font License.' },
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
