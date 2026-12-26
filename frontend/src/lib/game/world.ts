// Scene geometry for the camp. This is presentation only: where things stand on the art.
// What exists (stage, NPCs) comes from the server in `state.world`.

/** Floating island from Tantus's Mk45 prototype (the empty building plots already covered with grass). */
export const CAMP_ART = '/game/world/camp-island.webp'
/** Alpha mask of the island art's sky, so the sky can follow the time of day without touching the trees. */
export const CAMP_SKY_MASK = '/game/world/camp-sky.webp'
export const CART_ART = '/game/world/cart.png'
export const PORO_SHEET = '/game/world/poro-sheet.png'
export const PORO_PORTRAIT = '/game/world/poro-portrait.webp'

export interface Spot { x: number; y: number }

/** All coordinates are percentages of the 3:2 art, so the layout scales with the container. */
export const CAMP_SCENE = {
  heroStart: { x: 50, y: 64 },
  cart: { x: 31.2, y: 46.5 },
  fire: { x: 50, y: 48.5 },
  /** Lanterns painted on the art. */
  lamps: [[45.8, 18.5], [53.7, 18.5], [46.2, 32], [53.8, 32], [35.3, 41], [64.7, 41], [35.3, 50.7], [64.7, 50.7],
    [46.1, 60], [53.9, 60], [54.5, 76.3], [46.3, 80.5]] as const,
  /** Convex polygon of walkable ground; clicks outside are ignored so the hero never leaves the island. */
  walkArea: [[14, 47], [24, 33], [34, 23], [66, 23], [76, 32], [77, 58], [75, 73], [62, 80], [40, 79], [24, 70], [14, 55]] as const,
  /** The campfire's stone ring: the hero walks around it. */
  fireRing: { x: 50, y: 49.5, rx: 5.2, ry: 5 },
}

/**
 * Where the NPCs stand on this art. The server still sends positions for the previous camp art, so the known ones
 * are placed here; an NPC that is not listed uses the server's position.
 */
const NPC_SPOTS: Record<string, Spot> = { poro: { x: 39, y: 54 }, liora: { x: 61, y: 53 } }
export const npcSpot = (n: { id: string; x: number; y: number }): Spot => NPC_SPOTS[n.id] ?? { x: n.x, y: n.y }

/** Things on the map that open a page. `y` is where they touch the ground. */
export const CAMP_PLACES = [
  { id: 'board', label: 'Papan quest', href: '/dashboard/tracker', art: '/game/world/camp-board.png', x: 8.4, y: 48.1, width: 7.2, minPx: 34 },
  { id: 'gate', label: 'Gerbang boss', href: '/dashboard/tracker/boss', art: '/game/world/camp-gate.png', x: 52.6, y: 87, width: 9.6, minPx: 40 },
] as const

export type DayPhase = 'pagi' | 'siang' | 'senja' | 'malam'

/** Morning 05–10, day 10–16, dusk 16–19, night 19–05, on the player's own clock (`state.timezone`, like quest days). */
export function dayPhase(timezone: string, now = new Date()): DayPhase {
  let h = now.getHours()
  try { h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: timezone }).format(now)) } catch { /* unknown timezone: device clock */ }
  return h >= 5 && h < 10 ? 'pagi' : h >= 10 && h < 16 ? 'siang' : h >= 16 && h < 19 ? 'senja' : 'malam'
}

export function insideWalkArea(x: number, y: number, poly: readonly (readonly number[])[] = CAMP_SCENE.walkArea): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  const f = CAMP_SCENE.fireRing
  return inside && Math.hypot((x - f.x) / f.rx, (y - f.y) / f.ry) > 1
}

/** Straight to the target, or by way of a point beside the campfire when the straight line would cross it. */
export function walkPath(from: Spot, to: Spot): Spot[] {
  const f = CAMP_SCENE.fireRing
  // In units of the ring, so the ellipse is a circle of radius 1 around the origin.
  const ax = (from.x - f.x) / f.rx, ay = (from.y - f.y) / f.ry, bx = (to.x - f.x) / f.rx, by = (to.y - f.y) / f.ry
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy
  if (!len2) return [to]
  const t = clamp(-(ax * dx + ay * dy) / len2, 0, 1)
  if (Math.hypot(ax + t * dx, ay + t * dy) >= 1) return [to]
  const len = Math.sqrt(len2)
  const side = ax * dy - ay * dx >= 0 ? 1 : -1 // the side of the fire the line already passes on
  return [{ x: f.x + side * (dy / len) * 1.6 * f.rx, y: f.y - side * (dx / len) * 1.6 * f.ry }, to]
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
