'use client'

import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { lpcAssetIds, multiply, recolor, reskin, type LpcManifest, type Look } from '@/lib/game/lpc'

/**
 * front: the repo's own LPC strips (facing the viewer). combat / slash: Mk42's right-facing strips of the same
 * LPC layers (public/game/mk42/lpc-right, same LpcManifest format), used in the boss arena.
 */
export type SpritePose = 'front' | 'combat' | 'slash'
const MANIFEST_URL: Record<SpritePose, string> = {
  front: '/game/lpc/manifest.json',
  combat: '/game/mk42/lpc-right/combat.json',
  slash: '/game/mk42/lpc-right/slash.json',
}

const manifestCache = new Map<string, Promise<LpcManifest>>()
const imageCache = new Map<string, Promise<HTMLImageElement | null>>()
const frameCache = new Map<string, Promise<HTMLCanvasElement[]>>()

function loadManifest(pose: SpritePose): Promise<LpcManifest> {
  const url = MANIFEST_URL[pose]
  let p = manifestCache.get(url)
  if (!p) {
    p = fetch(url).then((r) => r.json())
    p.catch(() => manifestCache.delete(url))
    manifestCache.set(url, p)
  }
  return p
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

async function composeFrames(look: Look, pose: SpritePose): Promise<HTMLCanvasElement[]> {
  const manifest = await loadManifest(pose)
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
  return out
}

/** Composed frames are cached per look + pose, so switching pose (e.g. combat → slash) is instant. */
function framesFor(look: Look, pose: SpritePose): Promise<HTMLCanvasElement[]> {
  const key = `${pose}|${JSON.stringify(look)}`
  let p = frameCache.get(key)
  if (!p) {
    p = composeFrames(look, pose)
    p.catch(() => frameCache.delete(key))
    frameCache.set(key, p)
  }
  return p
}

/** Warm the cache for a pose that will be shown later (the boss arena preloads the slash). */
export function preloadCharacterSprite(look: Look, pose: SpritePose) {
  void framesFor(look, pose).catch(() => undefined)
}

interface Props {
  look: Look; size?: number; className?: string; label?: string
  pose?: SpritePose
  /** ms per frame; the idle default is 2 fps. */
  frameMs?: number
  /** false: play the frames once and hold the last one. */
  loop?: boolean
}

/**
 * Layered LPC paper-doll, drawn to a canvas. Idle animation (2 fps) is skipped
 * when the user prefers reduced motion. Falls back to a plain silhouette box
 * if the sprite sheets fail to load, so the page never breaks.
 */
export function CharacterSprite({ look, size = 128, className, label, pose = 'front', frameMs = 500, loop = true }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()
  const [frames, setFrames] = useState<HTMLCanvasElement[] | null>(null)
  const [failed, setFailed] = useState(false)

  const sig = JSON.stringify(look)
  useEffect(() => {
    let live = true
    framesFor(look, pose)
      .then((out) => { if (live) { setFrames(out); setFailed(false) } })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, pose])

  useEffect(() => {
    const c = ref.current
    if (!c || !frames) return
    const g = c.getContext('2d')!
    g.imageSmoothingEnabled = false
    let i = 0
    const draw = () => { g.clearRect(0, 0, c.width, c.height); g.drawImage(frames[loop ? i % frames.length : Math.min(i, frames.length - 1)], 0, 0, c.width, c.height) }
    draw()
    if (reduced || frames.length < 2) return
    const t = setInterval(() => {
      i++
      draw()
      if (!loop && i >= frames.length - 1) clearInterval(t)
    }, frameMs)
    return () => clearInterval(t)
  }, [frames, reduced, frameMs, loop])

  if (failed) {
    return (
      <div role="img" aria-label={label ?? 'Karakter'} className={className}
        style={{ width: size, height: size }}>
        <div className="w-full h-full flex items-center justify-center border-2 border-pixel-border text-pixel-muted font-press text-[0.5rem]">?</div>
      </div>
    )
  }
  return (
    <canvas ref={ref} width={64} height={64} role="img" aria-label={label ?? 'Karakter'} className={className}
      style={{ width: size, height: size, imageRendering: 'pixelated' }} />
  )
}
