'use client'

import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

/**
 * Night camp behind every tracker page: stars, moon, pines and a campfire. The idea comes from Tantus's Mk43/Mk45
 * prototype (mk43-sky-canvas), redrawn for our layout: the fire stands in the empty strip right of the cards, where
 * the prototype's position would be hidden behind them.
 *
 * Everything is drawn on a small canvas scaled up with hard pixels. Colours stay close to the page background so
 * text on it keeps its contrast. Reduced motion shows one still frame; a hidden tab stops drawing by itself (rAF).
 */
const FRAME_MS = 100
/** Tracker layout (TrackerShell): 252px sidebar, content up to 1240px with 28px padding. */
const gutterRight = (vw: number) => Math.max(0, vw - (252 + (vw - 252 + 1240) / 2 - 28))
const MIN_GUTTER = 120

const FIRE_W = 20
const FIRE_H = 26
const FLAME = ['', '', '#4a2127', '#6e2b2a', '#93382c', '#b84a2e', '#d9622f', '#e97f35', '#f2993c', '#f5b045', '#f5c542',
  '#f7d15f', '#f9dc80', '#fbe7a3', '#fdf0c4', '#fff6da']
const LOGS = [
  '......hll........llh......',
  '......llll......llll......',
  '..ss....lllllllllk....ss..',
  '.sssd..kllllllllllk..sssd.',
  '.sddd.ssk..kkkk..kss.sddd.',
  '..dd.ssssd.sss.ssssd..dd..',
  '.....sdddd.sdd.sdddd......',
]
const LOG_COLOURS: Record<string, string> = { h: '#9a6a44', l: '#6b4530', k: '#452c22', s: '#57647a', d: '#39445a' }
/** x (share of the width), height in pixels, distance below the horizon. */
const PINES = [[0.17, 34, 8], [0.21, 24, 3], [0.26, 44, 14], [0.33, 22, 2], [0.4, 30, 6], [0.48, 20, 1], [0.56, 26, 4],
  [0.64, 36, 9], [0.7, 22, 2], [0.77, 30, 5], [0.83, 24, 2], [0.985, 46, 13]]

/** Same "random" numbers on every visit, so stars and embers keep their places. */
const spread = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

function drawScene(w: number, h: number, horizon: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!
  const band = (colour: string, y: number) => { g.fillStyle = colour; g.fillRect(0, y, w, h - y) }
  band('#0e121d', 0)
  band('#0f1523', Math.round(horizon * 0.42))
  band('#11192b', Math.round(horizon * 0.72))
  for (let x = 0; x < w; x++) {
    const far = horizon - 6 + Math.round(Math.sin(x * 0.021) * 7 + Math.cos(x * 0.047) * 4)
    g.fillStyle = '#131d31'; g.fillRect(x, far, 1, h - far)
    const near = horizon + 4 + Math.round(Math.sin(x * 0.034 + 2) * 2)
    g.fillStyle = '#0f1922'; g.fillRect(x, near, 1, h - near)
  }
  g.fillStyle = '#0a1118'
  for (const [fx, size, drop] of PINES) {
    const x = Math.round(fx * w), top = horizon + drop - size
    for (let r = 0; r < size; r++) {
      const half = Math.max(0, Math.round((r % 7) * 0.5 + (r / size) * size * 0.2))
      g.fillRect(x - half, top + r, half * 2 + 1, 1)
    }
    g.fillRect(x - 1, top + size, 3, 4)
  }
  return c
}

/** One step of the classic "fire" automaton: heat rises, cools (faster at the sides) and drifts. */
function burn(heat: Uint8Array) {
  const mid = (FIRE_W - 1) / 2
  for (let x = 0; x < FIRE_W; x++) {
    heat[(FIRE_H - 1) * FIRE_W + x] = Math.abs(x - mid) <= 6 ? 13 + Math.floor(Math.random() * 3) : 0
  }
  for (let y = 0; y < FIRE_H - 1; y++) {
    for (let x = 0; x < FIRE_W; x++) {
      const from = Math.min(FIRE_W - 1, Math.max(0, x + Math.floor(Math.random() * 3) - 1))
      const cool = (Math.random() < 0.6 ? 1 : 0) + (Math.random() < Math.abs(x - mid) / 8 ? 1 : 0)
      heat[y * FIRE_W + x] = Math.max(0, heat[(y + 1) * FIRE_W + from] - cool)
    }
  }
}

export function CampfireBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const heat = new Uint8Array(FIRE_W * FIRE_H)
    for (let i = 0; i < 40; i++) burn(heat)
    let scene: HTMLCanvasElement, w = 0, h = 0, horizon = 0, fx = 0, fy = 0, strength = 1, moon = false, stars = 70, raf = 0, last = 0

    const measure = () => {
      const vw = window.innerWidth, vh = window.innerHeight, px = vw >= 1024 ? 4 : 3, gutter = gutterRight(vw)
      w = canvas.width = Math.ceil(vw / px); h = canvas.height = Math.ceil(vh / px)
      horizon = Math.round(h * 0.78)
      // Beside the cards when there is room; otherwise it glimmers between them, dimmer because text can pass over it.
      const beside = vw >= 1024 && gutter >= MIN_GUTTER
      fx = Math.round((beside ? vw - gutter / 2 : vw * 0.84) / px)
      fy = h - Math.round((vw >= 1024 ? 44 : 104) / px) // clear of the phone tab bar
      strength = beside ? 0.9 : vw >= 1024 ? 0.35 : 0.25
      moon = beside
      // On phones the text runs the full width, so stars would sit on it: few and faint there.
      stars = vw >= 1024 ? 70 : 24
      scene = drawScene(w, h, horizon)
    }

    const draw = (t: number) => {
      g.globalAlpha = 1
      g.drawImage(scene, 0, 0)
      g.fillStyle = '#f5e6c8'
      const faint = stars < 70
      for (let i = 0; i < stars; i++) {
        g.globalAlpha = (0.16 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.0012 + i * 1.7))) * (faint ? 0.5 : 1)
        const size = !faint && i % 9 === 0 ? 2 : 1
        g.fillRect(Math.floor(spread(i, 1) * w), Math.floor(spread(i, 2) * horizon * 0.8), size, size)
      }
      // Crescent moon: rows of [offset, length]. Without the empty strip it would only peek out behind the cards.
      g.globalAlpha = moon ? 0.4 : 0
      const mx = Math.round(w * 0.93), my = Math.round(h * 0.24)
      ;[[3, 5], [1, 5], [0, 4], [0, 3], [0, 3], [0, 3], [0, 4], [1, 5], [3, 5]].forEach(([x, n], r) => g.fillRect(mx + x, my + r, n, 1))

      const pulse = 1 + 0.06 * Math.sin(t * 0.004) + 0.04 * Math.sin(t * 0.011)
      const glow = g.createRadialGradient(fx, fy - 8, 2, fx, fy - 8, 46 * pulse)
      glow.addColorStop(0, 'rgba(245,160,70,.34)')
      glow.addColorStop(0.45, 'rgba(230,130,60,.12)')
      glow.addColorStop(1, 'rgba(230,130,60,0)')
      g.globalAlpha = strength
      g.fillStyle = glow
      g.fillRect(fx - 52, fy - 60, 104, 104)

      LOGS.forEach((row, y) => Array.from(row).forEach((k, x) => {
        if (k === '.') return
        g.fillStyle = LOG_COLOURS[k]; g.fillRect(fx - 13 + x, fy - 3 + y, 1, 1)
      }))
      for (let y = 0; y < FIRE_H; y++) {
        for (let x = 0; x < FIRE_W; x++) {
          const colour = FLAME[heat[y * FIRE_W + x]]
          if (colour) { g.fillStyle = colour; g.fillRect(fx - FIRE_W / 2 + x, fy - FIRE_H - 1 + y, 1, 1) }
        }
      }
      g.fillStyle = '#f5b045'
      for (let i = 0; i < 7; i++) {
        const life = (t * 0.00022 + spread(i, 3)) % 1
        g.globalAlpha = strength * (1 - life) * 0.8
        g.fillRect(Math.round(fx + (spread(i, 4) - 0.5) * 12 + Math.sin(t * 0.0015 + i * 2) * 5 * life), Math.round(fy - 14 - life * 52), 1, 1)
      }
    }

    const loop = (t: number) => {
      if (t - last >= FRAME_MS) { last = t; burn(heat); draw(t) }
      raf = requestAnimationFrame(loop)
    }
    const resize = () => { measure(); draw(last) }
    resize()
    window.addEventListener('resize', resize)
    if (!reduced) raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize) }
  }, [reduced])

  return <canvas ref={ref} data-campfire="" aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full [image-rendering:pixelated]" />
}
