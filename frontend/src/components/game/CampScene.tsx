'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'
import { CAMP_ART, CAMP_PLACES, CAMP_SCENE, CART_ART, PORO_PORTRAIT, clamp, dayPhase, insideWalkArea, npcSpot, walkPath, type DayPhase, type Spot } from '@/lib/game/world'
import type { Look } from '@/lib/game/lpc'
import type { World, WorldNpc } from '@/lib/game/types'
import { CampLight, SPRITE_LIGHT } from './CampLight'
import { CharacterSprite, preloadCharacterSprite, type SpritePose } from './CharacterSprite'
import { Modal } from './Modal'
import { PoroSprite } from './PoroSprite'
import { WithCompanion } from './WithCompanion'
import { GameButton, GameIcon, GamePanel, gameButtonVariants } from './ui'

const npcLook = (n: WorldNpc): Look | null => n.look ? {
  gender: n.look.gender, hairStyle: n.look.hair_style, hairColor: n.look.hair_color,
  skinTone: n.look.skin_tone, equipped: n.look.equipped,
} : null

type Facing = 'down' | 'right' | 'left'

/** Mk42 plays the walk strip at 100 ms a frame (reluma-world.js camp click handler). */
const WALK_FRAME_MS = 100
/** Steady walking speed: the island is much wider than Mk42's camp, where every walk took 1.2 s. */
const WALK_MS_PER_PERCENT = 42
const PHASE_LABEL: Record<DayPhase, string> = { pagi: 'Pagi', siang: 'Siang', senja: 'Senja', malam: 'Malam' }
/** Below this map width the names of the board and the gate would cover people, so only the pictures are shown. */
const PLACE_LABEL_MIN = 560

/**
 * Which way the hero faces for a move of (dx, dy) in rendered pixels. Like Mk42 the longer axis decides
 * (reluma-world.js: left/right/up/down). Mk42 has walk strips only for down and right, so (Alex, reskin-v2 2.10b):
 * left mirrors right, and walking up, which has no back-facing strip, uses the side walk of its horizontal
 * direction (straight up keeps the side the hero last faced).
 */
export function facingFor(dx: number, dy: number, last: Facing): Facing {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right'
  if (dy > 0) return 'down'
  if (dx < 0) return 'left'
  if (dx > 0) return 'right'
  return last === 'down' ? 'right' : last
}

/**
 * The camp: a 3:2 map with the player's character, Poro's stall and whoever has arrived (from
 * `state.world`, Ata's sprint17 logic). Tapping open ground walks the hero there; tapping an NPC opens their
 * dialogue. Walking is cosmetic: it never writes anything or pays anything. NPCs are real buttons, so the
 * whole scene is reachable by keyboard without the walking.
 *
 * reskin-v2: Mk42 frame (panel bars, buttons) and a real walk (T-10): the 9-frame LPC walk plays while the hero
 * moves, then the hero stops facing the way they walked. Reduced motion moves instantly with no walk frames.
 *
 * The map is the island of Tantus's Mk45 prototype. Its light follows the time of day on the player's own clock
 * (CampLight), the hero walks around the campfire, and the quest board and boss gate are links to those pages.
 */
export function CampScene({ world, hero, heroName, timezone }: { world: World; hero: Look; heroName: string | null; timezone: string }) {
  const reduced = usePrefersReducedMotion()
  const mapRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const stopTimer = useRef<ReturnType<typeof setTimeout>>()
  const [width, setWidth] = useState(640)
  const [pos, setPos] = useState<Spot>(CAMP_SCENE.heroStart)
  const [phase, setPhase] = useState<DayPhase>(() => dayPhase(timezone))
  const [move, setMove] = useState({ facing: 'down' as Facing, walking: false, ms: 0 })
  const [zoom, setZoom] = useState(false)
  const [talking, setTalking] = useState<WorldNpc | null>(null)

  useEffect(() => {
    setPhase(dayPhase(timezone))
    const every = setInterval(() => setPhase(dayPhase(timezone)), 60_000)
    return () => clearInterval(every)
  }, [timezone])

  // Sprite sizes follow the map's rendered width (clamped like the original design: bigger on wide maps, never tiny).
  useEffect(() => {
    const el = mapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const heroPx = clamp(width * 0.092, 50, 92)
  const npcPx = clamp(width * 0.072, 42, 70)
  const poroPx = clamp(width * 0.056, 34, 56)
  const cartPx = clamp(width * 0.075, 40, 84)

  // Compose the walk poses before the first tap, so the hero never pauses on the old pose.
  const heroSig = JSON.stringify(hero)
  useEffect(() => {
    if (reduced) return
    for (const p of ['walk-down', 'walk-right', 'idle-right'] as const) preloadCharacterSprite(hero, p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroSig, reduced])
  useEffect(() => () => clearTimeout(stopTimer.current), [])

  /** Walks the remaining points one after the other; each leg has its own direction and length. */
  const follow = useCallback((from: Spot, path: Spot[], last: Facing) => {
    const [to, ...rest] = path
    const map = mapRef.current
    if (!to || !map) return
    const dx = to.x - from.x, dy = (to.y - from.y) * (map.offsetHeight / map.offsetWidth) // both in % of the width
    const facing = facingFor(dx, dy, last)
    const ms = Math.max(250, Math.round(Math.hypot(dx, dy) * WALK_MS_PER_PERCENT))
    setPos(to)
    setMove({ facing, walking: true, ms })
    stopTimer.current = setTimeout(() => {
      if (rest.length) follow(to, rest, facing)
      else setMove((m) => ({ ...m, walking: false }))
    }, ms)
  }, [])

  const walk = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    const map = e.currentTarget
    const r = map.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100
    const y = ((e.clientY - r.top) / r.height) * 100
    if (!insideWalkArea(x, y)) return
    // Measure from where the hero is drawn right now (mid-walk the CSS transition is still on its way).
    const h = heroRef.current
    const from = h
      ? { x: (parseFloat(getComputedStyle(h).left) / r.width) * 100, y: (parseFloat(getComputedStyle(h).top) / r.height) * 100 }
      : pos
    clearTimeout(stopTimer.current)
    if (reduced) {
      setPos({ x, y })
      setMove({ facing: facingFor((x - from.x) * r.width, (y - from.y) * r.height, move.facing), walking: false, ms: 0 })
      return
    }
    follow(from, walkPath(from, { x, y }), move.facing)
  }, [pos, move.facing, reduced, follow])

  // Zooming in recentres the scrolling viewport on the hero.
  useEffect(() => {
    const sc = scrollRef.current, map = mapRef.current
    if (!sc || !map) return
    if (!zoom) { sc.scrollLeft = 0; sc.scrollTop = 0; return }
    sc.scrollLeft = (pos.x / 100) * map.offsetWidth - sc.clientWidth / 2
    sc.scrollTop = (pos.y / 100) * map.offsetHeight - sc.clientHeight / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  const pose: SpritePose = move.walking
    ? (move.facing === 'down' ? 'walk-down' : 'walk-right')
    : (move.facing === 'down' ? 'front' : 'idle-right')
  const people = world.npcs.length + 1 // + the player
  const lit = { filter: SPRITE_LIGHT[phase] }

  return (
    <GamePanel as="section" padding="none" aria-label={world.stage.name} className="overflow-hidden">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b-2 border-pixel-border bg-lq-inner px-4">
        <span className="inline-flex items-center gap-2 font-body text-sm font-semibold text-[#C6D4E8]">
          <GameIcon name="camp" className="text-pixel-gold" />{world.stage.name}
        </span>
        <button type="button" aria-pressed={zoom} onClick={() => setZoom((z) => !z)}
          className="inline-flex min-h-11 items-center gap-2 px-2 font-body text-sm font-semibold text-[#C0D0E3] hover:text-pixel-gold min-[1000px]:min-h-10">
          <GameIcon name="map" />{zoom ? 'Seluruh peta' : 'Perbesar'}
        </button>
      </div>

      <div ref={scrollRef} className={cn('touch-pan-x touch-pan-y overflow-auto', zoom && 'h-[clamp(350px,43vw,min(580px,calc(100dvh-260px)))]')}>
        {/* isolate: things on the map are stacked by their y (up to ~90), which must stay below dialogs and the bars. */}
        <div ref={mapRef} role="group" aria-label="Camp di pulau hutan melayang"
          onClick={walk}
          className={cn('relative isolate aspect-[3/2] select-none bg-cover bg-center', zoom ? 'w-[130%] min-w-[760px] max-w-none' : 'w-full')}
          style={{ backgroundImage: `url(${CAMP_ART})`, imageRendering: 'pixelated' }}>

          <CampLight phase={phase} />

          {/* Fire sparks: decorative, off for reduced motion. */}
          <div aria-hidden="true" className="pointer-events-none absolute" style={{ left: `${CAMP_SCENE.fire.x - 1}%`, top: `${CAMP_SCENE.fire.y - 5}%`, width: '2%', height: '3%', zIndex: 50 }}>
            {[0, 40, 20].map((left, i) => (
              <i key={i} className="absolute bottom-0 block h-[3px] w-[3px] bg-[#ffe49a] opacity-0 shadow-[0_0_8px_#efa240] motion-safe:animate-camp-ember"
                style={{ left: `${left + 20}%`, animationDelay: `${i * 1.35}s` }} />
            ))}
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={CART_ART} alt="" aria-hidden="true" draggable={false}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${CAMP_SCENE.cart.x}%`, top: `${CAMP_SCENE.cart.y}%`, width: cartPx, zIndex: 46, imageRendering: 'pixelated', ...lit }} />

          {CAMP_PLACES.map((p) => (
            <Link key={p.id} href={p.href} aria-label={p.label}
              className="group absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-full flex-col items-center justify-end no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pixel-gold"
              style={{ left: `${p.x}%`, top: `${p.y}%`, zIndex: Math.round(p.y) }}>
              {width >= PLACE_LABEL_MIN && (
                <span className="mb-1 whitespace-nowrap border border-pixel-gold-dark bg-[#0c192eea] px-2 py-0.5 font-body text-xs font-semibold text-pixel-gold group-hover:border-pixel-gold group-hover:text-white">{p.label}</span>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.art} alt="" draggable={false} className="max-w-none group-hover:brightness-110"
                style={{ width: Math.max(p.minPx, (p.width / 100) * width), imageRendering: 'pixelated', ...lit }} />
            </Link>
          ))}

          {world.npcs.map((n) => ({ n, at: npcSpot(n) })).map(({ n, at }) => (
            <button key={n.id} type="button" onClick={() => setTalking(n)}
              aria-label={`Bicara dengan ${n.name}, ${n.role}`}
              className="absolute flex min-w-11 -translate-x-1/2 -translate-y-[85%] cursor-pointer flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pixel-gold"
              style={{ left: `${at.x}%`, top: `${at.y}%`, zIndex: Math.round(at.y) + 1 }}>
              <span className="block" style={lit}>{n.kind === 'cast' ? <PoroSprite size={poroPx} /> : <NpcSprite npc={n} size={npcPx} />}</span>
              <span className="mt-0.5 whitespace-nowrap border border-[#83939e60] bg-[#0c192eea] px-2 py-0.5 font-body text-xs font-semibold text-white">{n.name}</span>
            </button>
          ))}

          <div ref={heroRef} data-facing={move.facing} data-walking={move.walking || undefined}
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-[85%] flex-col items-center"
            style={{
              left: `${pos.x}%`, top: `${pos.y}%`, zIndex: Math.round(pos.y),
              transition: move.ms ? `left ${move.ms}ms linear, top ${move.ms}ms linear` : undefined,
            }}>
            {/* Left is the right-facing art mirrored; the name tag below stays readable. The companion sits outside
                the mirror, at the hero's lower right like Mk42, at 42 % (Mk42's camp CSS blew it up to hero size). */}
            <WithCompanion pet={hero.equipped?.pet}>
              <div style={{ ...lit, transform: move.facing === 'left' ? 'scaleX(-1)' : undefined }}>
                <CharacterSprite look={hero} size={heroPx} pose={pose} frameMs={move.walking ? WALK_FRAME_MS : 500}
                  label={`Karakter ${heroName ?? ''}`.trim()} />
              </div>
            </WithCompanion>
            <span className="mt-0.5 max-w-[10rem] overflow-hidden text-ellipsis whitespace-nowrap border border-pixel-gold-dark bg-[#0c192eea] px-2 py-0.5 font-body text-xs font-semibold text-pixel-gold">{heroName ?? 'Kamu'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t-2 border-pixel-border bg-lq-inner px-4 py-2.5 font-body text-xs text-lq-body">
        <span className="inline-flex items-center gap-2"><i className="block h-[5px] w-[5px] bg-pixel-green" aria-hidden="true" />{people} penghuni di camp · {PHASE_LABEL[phase]}, mengikuti jammu</span>
        <span>Sentuh tanah untuk berjalan · pilih NPC untuk bicara</span>
      </div>

      {talking && (
        <Modal title={`${talking.name}, ${talking.role}`} onClose={() => setTalking(null)}>
          <div className="flex items-start gap-4">
            <div className="grid h-24 w-24 flex-none place-items-center border-2 border-pixel-border bg-lq-inner">
              {talking.kind === 'cast'
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={PORO_PORTRAIT} alt={`Potret ${talking.name}`} className="h-full w-full object-contain" style={{ imageRendering: 'pixelated' }} />
                : <NpcSprite npc={talking} size={88} />}
            </div>
            <div className="min-w-0 space-y-1">
              <p className="font-pixel text-[22px] font-semibold leading-tight text-white">{talking.name}</p>
              <p className="font-body text-xs font-bold uppercase tracking-[1.4px] text-pixel-gold">{talking.role}</p>
              <p className="pt-1 font-body text-sm leading-relaxed text-[#E5ECF6]">{talking.line}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <GameButton variant="ghost" className="w-full sm:w-auto" onClick={() => setTalking(null)}>Tutup</GameButton>
            <Link href={talking.action.href} className={cn(gameButtonVariants({ variant: 'primary', size: 'md' }), 'w-full no-underline sm:w-auto')}>{talking.action.label}</Link>
          </div>
        </Modal>
      )}
    </GamePanel>
  )
}

function NpcSprite({ npc, size }: { npc: WorldNpc; size: number }) {
  const look = npcLook(npc)
  if (!look) return <div style={{ width: size, height: size }} aria-hidden="true" />
  return <CharacterSprite look={look} size={size} label={npc.name} />
}
