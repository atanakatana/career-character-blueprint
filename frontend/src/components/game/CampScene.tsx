'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'
import { CAMP_ART, CAMP_SCENE, CART_ART, PORO_PORTRAIT, clamp, insideWalkArea } from '@/lib/game/world'
import type { Look } from '@/lib/game/lpc'
import type { World, WorldNpc } from '@/lib/game/types'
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
/** Every walk takes 1.2 s, as in Mk42 (reluma-world.css .r-camphero transition: left/top 1.2s linear). */
const WALK_MS = 1200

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
 */
export function CampScene({ world, hero, heroName }: { world: World; hero: Look; heroName: string | null }) {
  const reduced = usePrefersReducedMotion()
  const mapRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const stopTimer = useRef<ReturnType<typeof setTimeout>>()
  const [width, setWidth] = useState(640)
  const [pos, setPos] = useState(CAMP_SCENE.heroStart)
  const [move, setMove] = useState({ facing: 'down' as Facing, walking: false, ms: 0 })
  const [zoom, setZoom] = useState(false)
  const [talking, setTalking] = useState<WorldNpc | null>(null)

  // Sprite sizes follow the map's rendered width (clamped like the original design: bigger on wide maps, never tiny).
  useEffect(() => {
    const el = mapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const heroPx = clamp(width * 0.105, 52, 104)
  const npcPx = clamp(width * 0.08, 44, 78)
  const poroPx = clamp(width * 0.065, 36, 64)
  const cartPx = clamp(width * 0.1, 58, 100)

  // Compose the walk poses before the first tap, so the hero never pauses on the old pose.
  const heroSig = JSON.stringify(hero)
  useEffect(() => {
    if (reduced) return
    for (const p of ['walk-down', 'walk-right', 'idle-right'] as const) preloadCharacterSprite(hero, p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroSig, reduced])
  useEffect(() => () => clearTimeout(stopTimer.current), [])

  const walk = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    const map = e.currentTarget
    const r = map.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100
    const y = ((e.clientY - r.top) / r.height) * 100
    if (!insideWalkArea(x, y)) return
    // Measure from where the hero is drawn right now (mid-walk the CSS transition is still on its way).
    const h = heroRef.current
    const fromX = h ? parseFloat(getComputedStyle(h).left) : (pos.x / 100) * r.width
    const fromY = h ? parseFloat(getComputedStyle(h).top) : (pos.y / 100) * r.height
    const dx = e.clientX - r.left - fromX, dy = e.clientY - r.top - fromY
    clearTimeout(stopTimer.current)
    const facing = facingFor(dx, dy, move.facing)
    setPos({ x, y })
    if (reduced) { setMove({ facing, walking: false, ms: 0 }); return }
    setMove({ facing, walking: true, ms: WALK_MS })
    stopTimer.current = setTimeout(() => setMove((m) => ({ ...m, walking: false })), WALK_MS)
  }, [pos.x, pos.y, move.facing, reduced])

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
        <div ref={mapRef} role="group" aria-label="Camp di pulau hutan melayang"
          onClick={walk}
          className={cn('relative aspect-[3/2] select-none bg-cover bg-center', zoom ? 'w-[130%] min-w-[760px] max-w-none' : 'w-full')}
          style={{ backgroundImage: `url(${CAMP_ART})`, imageRendering: 'pixelated' }}>

          {/* Fire sparks: decorative, off for reduced motion. */}
          <div aria-hidden="true" className="pointer-events-none absolute" style={{ left: `${CAMP_SCENE.embers.x}%`, top: `${CAMP_SCENE.embers.y}%`, width: '2%', height: '3%', zIndex: 2 }}>
            {[0, 40, 20].map((left, i) => (
              <i key={i} className="absolute bottom-0 block h-[3px] w-[3px] bg-[#ffe49a] opacity-0 shadow-[0_0_8px_#efa240] motion-safe:animate-camp-ember"
                style={{ left: `${left + 20}%`, animationDelay: `${i * 1.35}s` }} />
            ))}
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={CART_ART} alt="" aria-hidden="true" draggable={false}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${CAMP_SCENE.cart.x}%`, top: `${CAMP_SCENE.cart.y}%`, width: cartPx, zIndex: 46, imageRendering: 'pixelated' }} />

          {world.npcs.map((n) => (
            <button key={n.id} type="button" onClick={() => setTalking(n)}
              aria-label={`Bicara dengan ${n.name}, ${n.role}`}
              className="absolute flex min-w-11 -translate-x-1/2 -translate-y-[85%] cursor-pointer flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pixel-gold"
              style={{ left: `${n.x}%`, top: `${n.y}%`, zIndex: Math.round(n.y) + 1 }}>
              {n.kind === 'cast' ? <PoroSprite size={poroPx} /> : <NpcSprite npc={n} size={npcPx} />}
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
              <div style={move.facing === 'left' ? { transform: 'scaleX(-1)' } : undefined}>
                <CharacterSprite look={hero} size={heroPx} pose={pose} frameMs={move.walking ? WALK_FRAME_MS : 500}
                  label={`Karakter ${heroName ?? ''}`.trim()} />
              </div>
            </WithCompanion>
            <span className="mt-0.5 max-w-[10rem] overflow-hidden text-ellipsis whitespace-nowrap border border-pixel-gold-dark bg-[#0c192eea] px-2 py-0.5 font-body text-xs font-semibold text-pixel-gold">{heroName ?? 'Kamu'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t-2 border-pixel-border bg-lq-inner px-4 py-2.5 font-body text-xs text-lq-body">
        <span className="inline-flex items-center gap-2"><i className="block h-[5px] w-[5px] bg-pixel-green" aria-hidden="true" />{people} penghuni di camp</span>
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
