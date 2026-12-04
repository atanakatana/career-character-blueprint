'use client'

import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { lpcAssetIds, multiply, recolor, reskin, type LpcManifest, type Look } from '@/lib/game/lpc'

let manifestPromise: Promise<LpcManifest> | null = null
const imageCache = new Map<string, Promise<HTMLImageElement | null>>()

function loadManifest(): Promise<LpcManifest> {
  manifestPromise ??= fetch('/game/lpc/manifest.json').then((r) => r.json())
  return manifestPromise
}
function loadImage(url: string): Promise<HTMLImageElement | null> {
  let p = imageCache.get(url)
  if (!p) {
    p = new Promise((resolve) => {
      const im = new Image()
      im.onload = () => resolve(im)
      im.onerror = () => resolve(null)
      im.src = url
    })
    imageCache.set(url, p)
  }
  return p
}

interface Props { look: Look; size?: number; className?: string; label?: string }

/**
 * Layered LPC paper-doll, drawn to a canvas. Idle animation (2 fps) is skipped
 * when the user prefers reduced motion. Falls back to a plain silhouette box
 * if the sprite sheets fail to load, so the page never breaks.
 */
export function CharacterSprite({ look, size = 128, className, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()
  const [frames, setFrames] = useState<HTMLCanvasElement[] | null>(null)
  const [failed, setFailed] = useState(false)

  const sig = JSON.stringify(look)
  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const manifest = await loadManifest()
        const parts = lpcAssetIds(look)
        const layers: { img: HTMLImageElement; z: number; frames: number; size: number; kind: string; tint?: [number, number, number] }[] = []
        for (const p of parts) {
          for (const l of manifest[p.id] ?? []) {
            const img = await loadImage(l.url)
            if (img) layers.push({ img, z: l.z, frames: l.frames, size: l.size, kind: p.kind, tint: p.tint })
          }
        }
        if (!layers.length) throw new Error('no layers')
        layers.sort((a, b) => a.z - b.z)
        const n = Math.max(...layers.map((l) => l.frames))
        const out: HTMLCanvasElement[] = []
        for (let f = 0; f < n; f++) {
          const frame = document.createElement('canvas')
          frame.width = frame.height = 64
          const g = frame.getContext('2d')!
          g.imageSmoothingEnabled = false
          for (const l of layers) {
            const one = document.createElement('canvas')
            one.width = one.height = l.size
            const og = one.getContext('2d', { willReadFrequently: true })!
            og.imageSmoothingEnabled = false
            og.drawImage(l.img, Math.min(f, l.frames - 1) * l.size, 0, l.size, l.size, 0, 0, l.size, l.size)
            if (l.kind !== 'gear' || l.tint) {
              const data = og.getImageData(0, 0, l.size, l.size)
              if (l.kind === 'hair') recolor(data.data, look.hairColor, true)
              else if (l.kind === 'skin') reskin(data.data, look.skinTone)
              else if (l.tint) multiply(data.data, l.tint)
              og.putImageData(data, 0, 0)
            }
            g.drawImage(one, (64 - l.size) / 2, (64 - l.size) / 2)
          }
          out.push(frame)
        }
        if (live) { setFrames(out); setFailed(false) }
      } catch {
        if (live) setFailed(true)
      }
    })()
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])

  useEffect(() => {
    const c = ref.current
    if (!c || !frames) return
    const g = c.getContext('2d')!
    g.imageSmoothingEnabled = false
    let i = 0
    const draw = () => { g.clearRect(0, 0, c.width, c.height); g.drawImage(frames[i % frames.length], 0, 0, c.width, c.height) }
    draw()
    if (reduced || frames.length < 2) return
    const t = setInterval(() => { i++; draw() }, 500)
    return () => clearInterval(t)
  }, [frames, reduced])

  if (failed) {
    return (
      <div role="img" aria-label={label ?? 'Karakter'} className={className}
        style={{ width: size, height: size }}>
        <div className="w-full h-full flex items-center justify-center border-2 border-pixel-border text-pixel-muted font-body font-semibold text-label-lg">?</div>
      </div>
    )
  }
  return (
    <canvas ref={ref} width={64} height={64} role="img" aria-label={label ?? 'Karakter'} className={className}
      style={{ width: size, height: size, imageRendering: 'pixelated' }} />
  )
}
