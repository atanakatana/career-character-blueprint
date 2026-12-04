'use client'

import { useEffect, useState } from 'react'
import { PixelPanel } from '@/components/ui/PixelPanel'
import { PixelLoader } from '@/components/ui/PixelLoader'

interface Credit { file: string; notes?: string; authors?: string[]; licenses?: string[]; urls?: string[] }

/** Attribution required by the Liberated Pixel Cup (CC-BY-SA / GPL) licences of the character art. */
export default function CreditsPage() {
  const [credits, setCredits] = useState<Record<string, Credit[]> | null>(null)
  useEffect(() => { fetch('/game/lpc/credits.json').then((r) => r.json()).then(setCredits).catch(() => setCredits({})) }, [])

  const authors = Array.from(new Set(Object.values(credits ?? {}).flat().flatMap((c) => c.authors ?? []))).sort((a, b) => a.localeCompare(b))
  return (
    <div className="space-y-5">
      <h1 className="font-pixel text-xl text-pixel-text">Kredit &amp; Lisensi Aset</h1>
      <PixelPanel padding="md" className="space-y-3">
        <p className="font-body text-sm text-pixel-text">
          Sprite karakter, zirah, dan senjata berasal dari <b>Liberated Pixel Cup (LPC)</b> melalui Universal LPC Spritesheet Character Generator.
          Aset ini dapat dipakai dengan syarat mencantumkan penulis dan lisensinya — halaman ini memenuhi syarat itu.
        </p>
        <p className="font-body text-sm">
          <a className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch text-pixel-blue underline" href="https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator" target="_blank" rel="noopener noreferrer">Repositori LPC ↗</a>{' · '}
          <a className="inline-flex items-center min-h-touch-sm max-lg:min-h-touch text-pixel-blue underline" href="https://opengameart.org/content/lpc-collection" target="_blank" rel="noopener noreferrer">Koleksi LPC di OpenGameArt ↗</a>
        </p>
        <p className="font-body text-xs text-pixel-muted">Sprite boss, companion, dan ilustrasi camp (latar, lapak, dan Poro) berasal dari prototipe LifeQuest Reluma; sumber dan lisensi aslinya belum tercatat di prototipe itu (lihat docs/GAMIFICATION.md).</p>
      </PixelPanel>
      <PixelPanel padding="md" className="space-y-2">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Penulis aset LPC ({authors.length})</h2>
        {credits === null ? <PixelLoader label="Memuat…" />
          : <p className="font-body text-sm text-pixel-muted break-words">{authors.join(', ')}</p>}
      </PixelPanel>
      <PixelPanel padding="md" className="space-y-2">
        <h2 className="font-body font-semibold text-label-lg text-pixel-text">Lisensi per aset</h2>
        <ul className="space-y-3">
          {Object.entries(credits ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, list]) => (
            <li key={k}>
              <p className="font-body font-semibold text-label text-pixel-gold">{k}</p>
              {list.map((c, i) => (
                <p key={i} className="font-body text-xs text-pixel-muted break-words">
                  {c.file}: {(c.authors ?? []).join(', ')} — {(c.licenses ?? []).join(', ')}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </PixelPanel>
    </div>
  )
}
