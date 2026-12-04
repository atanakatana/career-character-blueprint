// Scene geometry for the camp. This is presentation only: where things stand on the art.
// What exists (stage, NPCs and their positions) comes from the server in `state.world`.

export const CAMP_ART = '/game/world/camp.webp'
export const CART_ART = '/game/world/cart.png'
export const PORO_SHEET = '/game/world/poro-sheet.png'
export const PORO_PORTRAIT = '/game/world/poro-portrait.webp'

/** All coordinates are percentages of the 3:2 art, so the layout scales with the container. */
export const CAMP_SCENE = {
  heroStart: { x: 52, y: 67 },
  cart: { x: 24, y: 45.5 },
  embers: { x: 57, y: 43 },
  /** Convex polygon of walkable ground; clicks outside are ignored so the hero never leaves the island. */
  walkArea: [[27, 54], [43, 51], [72, 55], [72, 64], [56, 71], [32, 66]] as const,
}

export function insideWalkArea(x: number, y: number, poly: readonly (readonly number[])[] = CAMP_SCENE.walkArea): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
