import { CAMP_SCENE, CAMP_SKY_MASK, type DayPhase } from '@/lib/game/world'

/** Sky colours (only inside the sky mask), a tint over the land, and how bright the lanterns and the fire glow. */
const LIGHT: Record<DayPhase, { sky?: string; land?: string; lamps: number; fire: number }> = {
  pagi: { sky: 'linear-gradient(180deg,#6f9fce 0%,#a9c7dd 22%,#f3d3b0 40%)', land: 'linear-gradient(180deg,#fff3dc,#ffe9cf)', lamps: 0.2, fire: 0.4 },
  siang: { sky: 'linear-gradient(180deg,#5fa3dc 0%,#93c6e8 24%,#dcebee 42%)', lamps: 0, fire: 0.3 },
  senja: { sky: 'linear-gradient(180deg,#4a3f73 0%,#a3617c 22%,#eb9a68 40%)', land: 'linear-gradient(180deg,#ffc79c,#cfa3b4)', lamps: 0.65, fire: 0.75 },
  malam: { land: 'linear-gradient(180deg,#5a68a8,#6a74a4)', lamps: 1, fire: 1 },
}
/** People and objects are lit with a filter instead of the tint, so their name tags stay fully readable. */
export const SPRITE_LIGHT: Record<DayPhase, string | undefined> = {
  pagi: undefined, siang: undefined, senja: 'sepia(.18) brightness(.93)', malam: 'brightness(.8) saturate(.88)',
}

const spread = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const STARS = Array.from({ length: 34 }, (_, i) => ({ left: `${spread(i, 1) * 100}%`, top: `${spread(i, 2) * 26}%`, delay: `${-spread(i, 3) * 3.2}s`, big: i % 7 === 0 }))
const FIREFLIES = [[18, 62], [27, 41], [33, 72], [41, 28], [62, 30], [69, 66], [72, 44], [58, 74]] as const
const SKY_MASK = { maskImage: `url(${CAMP_SKY_MASK})`, WebkitMaskImage: `url(${CAMP_SKY_MASK})`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }

/**
 * Time of day on the camp map: decorative layers between the art and everything standing on it. Moving parts are
 * `motion-safe`, so with reduced motion the light is there but nothing flickers.
 */
export function CampLight({ phase }: { phase: DayPhase }) {
  const { sky, land, lamps, fire } = LIGHT[phase]
  const { fire: f } = CAMP_SCENE
  return (
    <div aria-hidden="true" data-phase={phase} className="pointer-events-none absolute inset-0 overflow-hidden">
      {land && <div className="absolute inset-0 mix-blend-multiply" style={{ background: land }} />}
      {sky && <div className="absolute inset-0 opacity-95" style={{ background: sky, ...SKY_MASK }} />}
      {phase === 'malam' && (
        <div className="absolute inset-0" style={SKY_MASK}>
          {STARS.map((s, i) => (
            <i key={i} className="absolute block bg-[#f5e6c8] motion-safe:animate-lq-mote" style={{ left: s.left, top: s.top, width: s.big ? 3 : 2, height: s.big ? 3 : 2, animationDelay: s.delay }} />
          ))}
        </div>
      )}
      {lamps > 0 && CAMP_SCENE.lamps.map(([x, y]) => (
        <i key={`${x}-${y}`} className="absolute block aspect-square w-[9%] -translate-x-1/2 -translate-y-1/2 mix-blend-screen"
          style={{ left: `${x}%`, top: `${y}%`, opacity: lamps, background: 'radial-gradient(circle,rgba(255,226,160,.8) 0 5%,rgba(255,170,70,.32) 25%,transparent 66%)' }} />
      ))}
      <div className="absolute aspect-[3/2] w-[34%] -translate-x-1/2 -translate-y-1/2 mix-blend-screen" style={{ left: `${f.x}%`, top: `${f.y}%`, opacity: fire }}>
        <i className="block h-full w-full motion-safe:animate-camp-glow" style={{ background: 'radial-gradient(ellipse,rgba(255,190,90,.62),rgba(255,140,60,.2) 38%,transparent 68%)' }} />
      </div>
      {(phase === 'malam' || phase === 'senja') && FIREFLIES.map(([x, y], i) => (
        <i key={x} className="absolute block h-[3px] w-[3px] bg-[#ffe08a] shadow-[0_0_6px_#ffd35c] motion-safe:animate-lq-mote" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.7}s` }} />
      ))}
    </div>
  )
}
