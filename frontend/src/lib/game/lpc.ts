// Paper-doll layer selection for the LPC character sprites in /public/game/lpc.
// Item id → LPC asset ids, adapted from the Reluma prototype's COSTUME/BOOTS/HELM maps.

export interface LpcLayer { z: number; url: string; frames: number; size: number }
export type LpcManifest = Record<string, LpcLayer[]>

const HAIR_KEY: Record<string, Record<string, string>> = {
  male:   { short: 'hair_m_short', spiky: 'hair_m_spiky', long: 'hair_m_long' },
  female: { long: 'hair_f_long', pony: 'hair_f_pony', braid: 'hair_f_braid' },
}
const COSTUME_KEY: Record<string, string[]> = {
  'c-leather': ['c-leather'], 'c-plate': ['c-plate', 'armlegs'], 'c-knight': ['c-legion', 'armlegs', 'cape'],
  'c-dragon': ['c-plate', 'armlegs', 'cape'], 'c-gold': ['c-plate', 'armlegs', 'cape'],
}
const BOOTS_KEY: Record<string, string[]> = { 'b-leather': ['boots'], 'b-plate': ['armfeet'], 'b-gold': ['armfeet'] }
const HELM_KEY: Record<string, string[]> = {
  'h-nasal': ['helm_nasal'], 'h-kettle': ['helm_kettle'], 'h-barbuta': ['helm_barbuta'],
  'h-bascinet': ['helm_bascinet'], 'h-greathelm': ['helm_greathelm'], 'h-legion': ['helm_legion'],
  'h-horned': ['helm_horned'], 'h-gold': ['helm_greathelm'],
}
/** Per-item colour multipliers for recoloured gear (r,g,b). */
export const ITEM_TINT: Record<string, [number, number, number]> = {
  'c-dragon': [1.55, 0.45, 0.45], 'c-knight': [0.85, 1.15, 0.9],
  'c-gold': [1.6, 1.25, 0.45], 'b-gold': [1.6, 1.25, 0.45], 'h-gold': [1.6, 1.25, 0.45],
}

export interface Look {
  gender: 'male' | 'female'; hairStyle: string; hairColor: string; skinTone: string
  equipped?: Partial<Record<string, string>>
}

/** Ordered asset ids to draw for a look (z-sorted later using each layer's z). */
export function lpcAssetIds(look: Look): { id: string; kind: 'skin' | 'hair' | 'gear'; tint?: [number, number, number] }[] {
  const s = look.gender === 'female' ? '_f' : '_m'
  const eq = look.equipped ?? {}
  const out: { id: string; kind: 'skin' | 'hair' | 'gear'; tint?: [number, number, number] }[] = [
    { id: `body${s}`, kind: 'skin' }, { id: `head${s}`, kind: 'skin' },
  ]
  const hair = HAIR_KEY[look.gender]?.[look.hairStyle]
  if (hair) out.push({ id: hair, kind: 'hair' })
  out.push({ id: `cloth_top${s}`, kind: 'gear' }, { id: `cloth_leg${s}`, kind: 'gear' })
  const push = (ids: string[] | undefined, tint?: [number, number, number]) =>
    ids?.forEach((c) => out.push({ id: `${c}${s}`, kind: 'gear', tint }))
  if (eq.armor) push(COSTUME_KEY[eq.armor], ITEM_TINT[eq.armor])
  if (eq.boots) push(BOOTS_KEY[eq.boots], ITEM_TINT[eq.boots]); else push(['boots'])
  if (eq.helm) push(HELM_KEY[eq.helm], ITEM_TINT[eq.helm])
  if (eq.weapon) out.push({ id: eq.weapon, kind: 'gear' })
  return out
}

// ── colour helpers (ported from the prototype) ──────────────────────────────
function hex(h: string) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }

export function recolor(d: Uint8ClampedArray, color: string, keepDark: boolean) {
  const [tr, tg, tb] = hex(color)
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    if (keepDark && l < 28) continue
    const f = Math.max(0.35, Math.min(1.65, 0.45 + (1.25 * (l - 20)) / 170))
    d[i] = Math.min(255, Math.round(tr * f)); d[i + 1] = Math.min(255, Math.round(tg * f)); d[i + 2] = Math.min(255, Math.round(tb * f))
  }
}

function rgb2hsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0
  if (d) { if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6; else if (mx === g) h = ((b - r) / d + 2) / 6; else h = ((r - g) / d + 4) / 6 }
  return [h, mx ? d / mx : 0, mx]
}
function hsv2rgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s)
  const m: [number, number, number][] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]]
  const [r, g, b] = m[i % 6]
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)]
}

export function reskin(d: Uint8ClampedArray, color: string) {
  const [r0, g0, b0] = hex(color)
  const [th, ts, tv] = rgb2hsv(r0, g0, b0)
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2])
    if (v < 0.18) continue
    if (s < 0.12 && v > 0.9) continue
    if (h > 0.16 && h < 0.92) continue
    const o = hsv2rgb(th, Math.min(1, s * (ts ? ts / 0.45 : 1)), Math.min(1, v * (tv ? tv / 0.88 : 1)))
    d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]
  }
}

export function multiply(d: Uint8ClampedArray, t: [number, number, number]) {
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    d[i] = Math.min(255, d[i] * t[0]); d[i + 1] = Math.min(255, d[i + 1] * t[1]); d[i + 2] = Math.min(255, d[i + 2] * t[2])
  }
}
