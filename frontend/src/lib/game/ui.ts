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
