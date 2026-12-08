'use client'

import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { lpcAssetIds, multiply, recolor, reskin, type LpcManifest, type Look } from '@/lib/game/lpc'

/**
 * front: the repo's own LPC strips (facing the viewer). combat / slash: Mk42's right-facing strips of the same
 * LPC layers (public/game/mk42/lpc-right, same LpcManifest format), used in the boss arena.
 * walk-down / walk-right / idle-right: Mk42's 9-frame walk and right-facing idle of the same layers
 * (public/game/mk42/lpc-walk, made by _reports/tools/extract_lpc_walk.py), used in the camp. Mk42 has no left or
 * up strips: the camp mirrors the right-facing ones for left.
 * thrust / shoot: Mk42's right-facing attack strips (public/game/mk42/lpc-attack), so each weapon attacks with the
 * move it has art for (Tombak, Arcane, Orb thrust; Busur shoots; the rest slash).
 */
export type SpritePose = 'front' | 'combat' | 'slash' | 'thrust' | 'shoot' | 'walk-down' | 'walk-right' | 'idle-right'
const MANIFEST_URL: Record<SpritePose, string> = {
  front: '/game/lpc/manifest.json',
  combat: '/game/mk42/lpc-right/combat.json',
  slash: '/game/mk42/lpc-right/slash.json',
  thrust: '/game/mk42/lpc-attack/thrust.json',
  shoot: '/game/mk42/lpc-attack/shoot.json',
  'walk-down': '/game/mk42/lpc-walk/walk-down.json',
  'walk-right': '/game/mk42/lpc-walk/walk-right.json',
  'idle-right': '/game/mk42/lpc-walk/idle-right.json',
}
/**
 * Weapon layers from Mk42 for every pose (public/game/mk42/lpc-weapons, made by
 * _reports/tools/extract_lpc_weapons.py), merged over the pose's manifest. The base manifests only carry
 * w-latihan, so the other 11 weapons were never drawn. The slash file also swaps w-latihan's held frame for
 * Mk42's oversize swing strip. Same LpcManifest format; lpc.ts is unchanged (weapons have no tint).
 */
const WEAPON_URL = (pose: SpritePose) => `/game/mk42/lpc-weapons/${pose}.json`

const manifestCache = new Map<string, Promise<LpcManifest>>()
const imageCache = new Map<string, Promise<HTMLImageElement | null>>()
const frameCache = new Map<string, Promise<HTMLCanvasElement[]>>()

function loadManifest(pose: SpritePose): Promise<LpcManifest> {
  let p = manifestCache.get(pose)
  if (!p) {
    // A missing weapon file must not cost the whole sprite: the base pose still draws without it.
    const weapons = fetch(WEAPON_URL(pose)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    p = Promise.all([fetch(MANIFEST_URL[pose]).then((r) => r.json()), weapons])
      .then(([base, extra]) => ({ ...base, ...extra }) as LpcManifest)
    p.catch(() => manifestCache.delete(pose))
    manifestCache.set(pose, p)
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
  // Oversize weapon strips (128/192 px swings) get a larger frame instead of being cropped to the 64 px cell
  // (Mk42 crops them, which hides most of the swing). The body stays the middle 64 px; see Props/render.
  const full = Math.max(64, ...layers.map((l) => l.size))
  const out: HTMLCanvasElement[] = []
  for (let f = 0; f < n; f++) {
    const frame = document.createElement('canvas')
    frame.width = frame.height = full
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
      g.drawImage(one, (full - l.size) / 2, (full - l.size) / 2)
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

/**
 * Shop/inventory icon for armour, boots and helms, which have no icon file (content.py icon=None). Drawn the Mk42
 * way (legacy-base.html gearIcon): the item's own LPC layers (frame 0, facing the viewer), server-side tint as on
 * the character, cropped to the opaque pixels and scaled up by a whole number. The item -> layer/tint mapping is
 * lpcAssetIds() itself, so icons always match what the item looks like when worn. Cached per item + gender.
 */
export type GearSlot = 'armor' | 'boots' | 'helm'
const gearCache = new Map<string, Promise<string | null>>()

export function gearIconUrl(itemId: string, slot: GearSlot, gender: 'male' | 'female'): Promise<string | null> {
  const key = `${itemId}|${gender}`
  let p = gearCache.get(key)
  if (!p) {
    p = drawGearIcon(itemId, slot, gender)
    p.catch(() => gearCache.delete(key))
    gearCache.set(key, p)
  }
  return p
}

async function drawGearIcon(itemId: string, slot: GearSlot, gender: 'male' | 'female'): Promise<string | null> {
  const s = gender === 'female' ? '_f' : '_m'
  // Only the layers this item adds: drop the base clothes, and the default boots unless the item is boots.
  const parts = lpcAssetIds({ gender, hairStyle: '', hairColor: '#000000', skinTone: '#000000', equipped: { [slot]: itemId } })
    .filter((p) => p.kind === 'gear' && p.id !== `cloth_top${s}` && p.id !== `cloth_leg${s}` && (slot === 'boots' || p.id !== `boots${s}`))
  if (!parts.length) return null
  const manifest = await loadManifest('front')
  const layers: { img: HTMLImageElement; z: number; size: number; tint?: [number, number, number] }[] = []
  for (const p of parts) {
    for (const l of manifest[p.id] ?? []) {
      const img = await loadImage(l.url)
      if (img) layers.push({ img, z: l.z, size: l.size, tint: p.tint })
    }
  }
  if (!layers.length) return null
  layers.sort((a, b) => a.z - b.z)
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingEnabled = false
  for (const l of layers) {
    const one = document.createElement('canvas')
    one.width = one.height = l.size
    const og = one.getContext('2d', { willReadFrequently: true })!
    og.imageSmoothingEnabled = false
    og.drawImage(l.img, 0, 0, l.size, l.size, 0, 0, l.size, l.size)
    if (l.tint) { const d = og.getImageData(0, 0, l.size, l.size); multiply(d.data, l.tint); og.putImageData(d, 0, 0) }
    g.drawImage(one, (64 - l.size) / 2, (64 - l.size) / 2)
  }
  const px = g.getImageData(0, 0, 64, 64).data
  let x0 = 64, y0 = 64, x1 = -1, y1 = -1
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    if (px[(y * 64 + x) * 4 + 3] > 4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 < 0) return null
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const k = Math.max(1, Math.min(Math.floor(60 / w), Math.floor(60 / h), 6))
  const out = document.createElement('canvas')
  out.width = out.height = 64
  const o = out.getContext('2d')!
  o.imageSmoothingEnabled = false
  o.drawImage(c, x0, y0, w, h, Math.round((64 - w * k) / 2), Math.round((64 - h * k) / 2), w * k, h * k)
  return out.toDataURL('image/png')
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
  /** Show the first frame only (a ready stance taken from an attack strip). */
  hold?: boolean
}

/**
 * Layered LPC paper-doll, drawn to a canvas. Idle animation (2 fps) is skipped
 * when the user prefers reduced motion. Falls back to a plain silhouette box
 * if the sprite sheets fail to load, so the page never breaks.
 */
export function CharacterSprite({ look, size = 128, className, label, pose = 'front', frameMs = 500, loop = true, hold = false }: Props) {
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
    if (reduced || hold || frames.length < 2) return
    const t = setInterval(() => {
      i++
      draw()
      if (!loop && i >= frames.length - 1) clearInterval(t)
    }, frameMs)
    return () => clearInterval(t)
  }, [frames, reduced, frameMs, loop, hold])

  if (failed) {
    return (
      <div role="img" aria-label={label ?? 'Karakter'} className={className}
        style={{ width: size, height: size }}>
        <div className="w-full h-full flex items-center justify-center border-2 border-pixel-border text-pixel-muted font-body text-sm font-bold">?</div>
      </div>
    )
  }
  // A frame larger than 64 px (oversize weapon) is drawn past the sprite's box on every side, so the body keeps
  // its size and place and the swing shows in full; the box itself (and anything laid out around it) is unchanged.
  const px = frames?.[0]?.width ?? 64
  if (px > 64) {
    const over = `${(-(px - 64) / 2 / 64) * 100}%`, span = `${(px / 64) * 100}%`
    return (
      <div role="img" aria-label={label ?? 'Karakter'} className={className} style={{ width: size, height: size, position: 'relative' }}>
        <canvas ref={ref} width={px} height={px} aria-hidden="true"
          style={{ position: 'absolute', left: over, top: over, width: span, height: span, maxWidth: 'none', imageRendering: 'pixelated', pointerEvents: 'none' }} />
      </div>
    )
  }
  return (
    <canvas ref={ref} width={64} height={64} role="img" aria-label={label ?? 'Karakter'} className={className}
      style={{ width: size, height: size, imageRendering: 'pixelated' }} />
  )
}
