import type { Category, Difficulty, Rarity } from './types'

export const CATEGORY_META: Record<Category, { label: string; glyph: string; color: string }> = {
  focus:        { label: 'Fokus',         glyph: '◎', color: '#4DA6FF' },
  discipline:   { label: 'Disiplin',      glyph: '▣', color: '#B98CFF' },
  knowledge:    { label: 'Ilmu',          glyph: '◆', color: '#5CE27A' },
  creativity:   { label: 'Kreativitas',   glyph: '✦', color: '#E56DB1' },
  wellbeing:    { label: 'Raga',          glyph: '▲', color: '#FF6B6B' },
  social:       { label: 'Sosial',        glyph: '●', color: '#FF9F6B' },
  productivity: { label: 'Produktivitas', glyph: '★', color: '#F5C542' },
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Mudah', normal: 'Sedang', hard: 'Sulit', epic: 'Epik',
}

/** One-time gold per achievement. Copy of the server's ACHIEVEMENT_GOLD (backend game/content.py), which the API does not send yet. */
export const ACHIEVEMENT_GOLD = 25

export const RARITY_META: Record<Rarity, { label: string; color: string }> = {
  common:    { label: 'Umum',      color: '#9AA5B8' },
  uncommon:  { label: 'Baik',      color: '#5CE27A' },
  rare:      { label: 'Langka',    color: '#4DA6FF' },
  epic:      { label: 'Epik',      color: '#B98CFF' },
  legendary: { label: 'Legenda',   color: '#F5C542' },
}

export const SLOT_LABEL: Record<string, string> = {
  weapon: 'Senjata', armor: 'Zirah', boots: 'Sepatu', helm: 'Helm', pet: 'Companion',
}

/**
 * Mk42 art per weekly boss, keyed by the server's boss.id (backend unchanged; same order as Mk42 R35_BOSSES
 * and the arena atlas). Bosses not listed (blank-canvas) keep the old strip + server tint and a plain stage.
 */
export const BOSS_ART: Record<string, { sheet: string; arena: string }> = {
  'procrastination': { sheet: '/game/mk42/bosses/kabut-sheet.png',     arena: '/game/mk42/arena/hutan-penundaan.webp' },
  'distraction':     { sheet: '/game/mk42/bosses/sirene-sheet.png',    arena: '/game/mk42/arena/menara-sinyal.webp' },
  'burnout':         { sheet: '/game/mk42/bosses/bara-sheet.png',      arena: '/game/mk42/arena/benteng-bara.webp' },
  'impostor':        { sheet: '/game/mk42/bosses/ragu-sheet.png',      arena: '/game/mk42/arena/aula-bayangan.webp' },
  'comfort-zone':    { sheet: '/game/mk42/bosses/rutinitas-sheet.png', arena: '/game/mk42/arena/reruntuhan-waktu.webp' },
  'overthinking':    { sheet: '/game/mk42/bosses/hidra-sheet.png',     arena: '/game/mk42/arena/rawa-pikiran.webp' },
}

export const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export const EVENT_KIND_LABEL: Record<string, string> = {
  interview: 'Interview', deadline: 'Deadline', meeting: 'Meeting', work: 'Kerja', study: 'Belajar',
  exercise: 'Olahraga', personal: 'Pribadi', other: 'Lainnya',
}

export const JOB_STATUS_META: Record<string, { label: string; color: string }> = {
  applied:   { label: 'Dilamar',   color: '#4DA6FF' },
  interview: { label: 'Interview', color: '#F5C542' },
  offer:     { label: 'Offer',     color: '#5CE27A' },
  rejected:  { label: 'Ditolak',   color: '#FF6B6B' },
}

export const fmt = (n: number) => n.toLocaleString('id-ID')

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return d.toLocaleDateString('id-ID', opts)
}

export function localIso(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
