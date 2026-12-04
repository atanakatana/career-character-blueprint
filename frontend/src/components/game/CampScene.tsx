'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { buttonVariants } from '@/components/ui/PixelButton'
import { PixelButton } from '@/components/ui/PixelButton'
import { cn } from '@/lib/utils'
import { CAMP_ART, CAMP_SCENE, CART_ART, PORO_PORTRAIT, clamp, insideWalkArea } from '@/lib/game/world'
import type { Look } from '@/lib/game/lpc'
import type { World, WorldNpc } from '@/lib/game/types'
import { CharacterSprite } from './CharacterSprite'
import { Icon } from './icons'
import { Modal } from './Modal'
import { PoroSprite } from './PoroSprite'

const npcLook = (n: WorldNpc): Look | null => n.look ? {
  gender: n.look.gender, hairStyle: n.look.hair_style, hairColor: n.look.hair_color,
  skinTone: n.look.skin_tone, equipped: n.look.equipped,
} : null

/**
 * The camp: a 3:2 map with the player's character, Poro's stall and whoever has arrived (from
 * `state.world`). Tapping open ground walks the hero there; tapping an NPC opens their dialogue.
 * Walking is cosmetic: it never writes anything or pays anything. NPCs are real buttons, so the
 * whole scene is reachable by keyboard without the walking.
 */
export function CampScene({ world, hero, heroName }: { world: World; hero: Look; heroName: string | null }) {
  const reduced = usePrefersReducedMotion()
  const mapRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [pos, setPos] = useState(CAMP_SCENE.heroStart)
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

  const walk = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100
    const y = ((e.clientY - r.top) / r.height) * 100
    if (insideWalkArea(x, y)) setPos({ x, y })
  }, [])

  // Zooming in recentres the scrolling viewport on the hero.
  useEffect(() => {
    const sc = scrollRef.current, map = mapRef.current
    if (!sc || !map) return
    if (!zoom) { sc.scrollLeft = 0; sc.scrollTop = 0; return }
    sc.scrollLeft = (pos.x / 100) * map.offsetWidth - sc.clientWidth / 2
    sc.scrollTop = (pos.y / 100) * map.offsetHeight - sc.clientHeight / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  const people = world.npcs.length + 1 // + the player

  return (
    <section aria-label={world.stage.name} className="pixel-panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 min-h-touch border-b-2 border-pixel-border bg-[#172234]">
        <span className="inline-flex items-center gap-2 font-body font-semibold text-label text-[#c6d4e8]">
          <Icon name="camp" size={16} className="text-pixel-gold" />{world.stage.name}
        </span>
        <button type="button" aria-pressed={zoom} onClick={() => setZoom((z) => !z)}
          className="inline-flex items-center gap-2 min-h-touch-sm max-lg:min-h-touch px-2 font-body font-semibold text-label text-[#c0d0e3] hover:text-pixel-gold">
          {zoom ? 'Seluruh peta' : 'Perbesar'}
        </button>
      </div>

      <div ref={scrollRef} className={cn('overflow-auto touch-pan-x touch-pan-y', zoom && 'h-[clamp(350px,43vw,580px)]')}>
        <div ref={mapRef} role="group" aria-label="Camp di pulau hutan melayang"
          onClick={walk}
          className={cn('relative aspect-[3/2] select-none bg-cover bg-center', zoom ? 'w-[130%] min-w-[760px] max-w-none' : 'w-full')}
          style={{ backgroundImage: `url(${CAMP_ART})`, imageRendering: 'pixelated' }}>

          {/* Fire sparks: decorative, off for reduced motion. */}
          <div aria-hidden="true" className="absolute pointer-events-none" style={{ left: `${CAMP_SCENE.embers.x}%`, top: `${CAMP_SCENE.embers.y}%`, width: '2%', height: '3%', zIndex: 2 }}>
            {[0, 40, 20].map((left, i) => (
              <i key={i} className="absolute bottom-0 block w-[3px] h-[3px] bg-[#ffe49a] shadow-[0_0_8px_#efa240] opacity-0 motion-safe:animate-camp-ember"
                style={{ left: `${left + 20}%`, animationDelay: `${i * 1.35}s` }} />
            ))}
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={CART_ART} alt="" aria-hidden="true" draggable={false}
            className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${CAMP_SCENE.cart.x}%`, top: `${CAMP_SCENE.cart.y}%`, width: cartPx, zIndex: 46, imageRendering: 'pixelated' }} />

          {world.npcs.map((n) => (
            <button key={n.id} type="button" onClick={() => setTalking(n)}
              aria-label={`Bicara dengan ${n.name}, ${n.role}`}
              className="absolute -translate-x-1/2 -translate-y-[85%] flex flex-col items-center min-w-touch cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-pixel-gold focus-visible:outline-offset-4"
              style={{ left: `${n.x}%`, top: `${n.y}%`, zIndex: Math.round(n.y) + 1 }}>
              {n.kind === 'cast' ? <PoroSprite size={poroPx} /> : <NpcSprite npc={n} size={npcPx} />}
              <span className="mt-0.5 px-2 py-0.5 bg-[#0c192eea] border border-[#83939e60] font-body font-semibold text-label text-pixel-text whitespace-nowrap">{n.name}</span>
            </button>
          ))}

          <div className={cn('absolute -translate-x-1/2 -translate-y-[85%] flex flex-col items-center pointer-events-none', !reduced && 'transition-[left,top] duration-700 ease-linear')}
            style={{ left: `${pos.x}%`, top: `${pos.y}%`, zIndex: Math.round(pos.y) }}>
            <CharacterSprite look={hero} size={heroPx} label={`Karakter ${heroName ?? ''}`.trim()} />
            <span className="mt-0.5 px-2 py-0.5 bg-[#0c192eea] border border-pixel-gold-dark font-body font-semibold text-label text-pixel-gold whitespace-nowrap max-w-[10rem] overflow-hidden text-ellipsis">{heroName ?? 'Kamu'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 border-t-2 border-pixel-border bg-[#141f2e] font-body text-label text-[#aebed3]">
        <span className="inline-flex items-center gap-2"><i className="block w-[5px] h-[5px] bg-[#78b98a]" aria-hidden="true" />{people} penghuni di camp</span>
        <span>Sentuh tanah untuk berjalan · pilih NPC untuk bicara</span>
      </div>

      {talking && (
        <Modal title={`${talking.name}, ${talking.role}`} onClose={() => setTalking(null)}>
          <div className="flex items-start gap-4">
            <div className="shrink-0 w-24 h-24 grid place-items-center bg-[#141c2b] border-2 border-pixel-border">
              {talking.kind === 'cast'
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={PORO_PORTRAIT} alt={`Potret ${talking.name}`} className="w-full h-full object-contain" style={{ imageRendering: 'pixelated' }} />
                : <NpcSprite npc={talking} size={88} />}
            </div>
            <div className="min-w-0 space-y-1">
              <p className="font-pixel text-xl text-pixel-text">{talking.name}</p>
              <p className="font-body font-semibold text-label uppercase tracking-widest text-pixel-gold">{talking.role}</p>
              <p className="font-body text-sm text-[#e5ecf6] pt-1">{talking.line}</p>
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-5">
            <PixelButton variant="secondary" className="w-full sm:w-auto" onClick={() => setTalking(null)}>Tutup</PixelButton>
            <Link href={talking.action.href} className={cn(buttonVariants({ variant: 'primary' }), 'w-full sm:w-auto')}>{talking.action.label}</Link>
          </div>
        </Modal>
      )}
    </section>
  )
}

function NpcSprite({ npc, size }: { npc: WorldNpc; size: number }) {
  const look = npcLook(npc)
  if (!look) return <div style={{ width: size, height: size }} aria-hidden="true" />
  return <CharacterSprite look={look} size={size} label={npc.name} />
}
