import { config } from '../config'
import { authedFetch } from '../auth'
import type {
  Achievement, AchievementRef, Agenda, Analytics, Board, BossHistoryItem, BossView, CalEvent, CalendarMonth, CharacterInput,
  CompanionView, CompleteResult, GameContent, GameState, Habit, HabitInput, HistoryItem, InventoryView, Job,
  JobsView, JournalEntry, Purchase, ShopView, SkillTreeView, TimelineItem,
} from './types'

const BASE = `${config.api.baseUrl}/api/game`

/** Thrown when the API answers 403 upgrade_required (account isn't tier2). */
export class UpgradeRequiredError extends Error {
  constructor() { super('upgrade_required') }
}

function detailOf(body: unknown, fallback: string): string {
  const d = (body as { detail?: unknown })?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((e: { msg?: string }) => e.msg ?? '').filter(Boolean).join(', ') || fallback
  return fallback
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authedFetch(`${BASE}${path}`, init)
  if (res.status === 403) {
    const body = await res.json().catch(() => ({}))
    if ((body as { detail?: string }).detail === 'upgrade_required') throw new UpgradeRequiredError()
    throw new Error(detailOf(body, 'Akses ditolak.'))
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(detailOf(body, `Permintaan gagal (${res.status}).`))
  }
  return res.json()
}

const json = (method: string, body?: unknown): RequestInit => ({
  method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
})

export const gameApi = {
  access: () => call<{ pro: boolean; tier: string | null }>('/access'),
  state: () => call<GameState>('/state'),
  content: () => call<GameContent>('/content'),
  saveCharacter: (data: CharacterInput) => call<GameState>('/character', json('PUT', data)),
  declareRest: () => call<GameState>('/rest-day', json('POST')),
  cancelRest: () => call<GameState>('/rest-day', json('DELETE')),

  board: () => call<Board>('/quests'),
  complete: (key: string, evidence: string) =>
    call<CompleteResult>(`/quests/${encodeURIComponent(key)}/complete`, json('POST', { evidence })),
  history: (limit = 30, offset = 0) => call<{ items: HistoryItem[] }>(`/quests/history?limit=${limit}&offset=${offset}`),
  generate: (reading: string, goal: string) =>
    call<{ source: string; count: number; board: Board }>('/quests/generate', json('POST', { reading, goal })),

  habits: () => call<{ habits: Habit[] }>('/habits'),
  createHabit: (d: HabitInput) => call<{ habits: Habit[]; key: string }>('/habits', json('POST', d)),
  updateHabit: (id: string, d: Partial<HabitInput>) => call<{ habits: Habit[] }>(`/habits/${id}`, json('PATCH', d)),
  archiveHabit: (id: string) => call<{ habits: Habit[] }>(`/habits/${id}`, json('DELETE')),

  boss: () => call<BossView>('/boss'),
  bossHistory: () => call<{ items: BossHistoryItem[] }>('/boss/history'),
  ultimate: () => call<{ hit: boolean; damage?: number; just_defeated: boolean; reward: { gold: number; career_xp: number } | null; boss_view: BossView; state: GameState; achievements: AchievementRef[] }>('/boss/ultimate', json('POST')),

  skills: () => call<SkillTreeView>('/skills'),
  unlockSkill: (id: string) => call<{ tree: SkillTreeView; state: GameState; achievements: AchievementRef[] }>(`/skills/${id}/unlock`, json('POST')),

  shop: () => call<ShopView>('/shop'),
  buy: (id: string) => call<{ shop: ShopView; state: GameState; achievements: AchievementRef[] }>(`/shop/${id}/buy`, json('POST')),
  inventory: () => call<InventoryView>('/inventory'),
  equip: (id: string) => call<{ inventory: InventoryView; state: GameState }>(`/inventory/${id}/equip`, json('POST')),
  unequip: (id: string) => call<{ inventory: InventoryView; state: GameState }>(`/inventory/${id}/unequip`, json('POST')),
  forge: (id: string) => call<{ forge_level: number; cost: number; inventory: InventoryView; state: GameState; achievements: AchievementRef[] }>(`/inventory/${id}/forge`, json('POST')),
  purchases: () => call<{ items: Purchase[] }>('/purchases'),

  companion: () => call<CompanionView>('/companion'),
  interact: () => call<CompanionView>('/companion/interact', json('POST')),
  achievements: () => call<{ items: Achievement[] }>('/achievements'),

  journal: (start?: string, end?: string) =>
    call<{ items: JournalEntry[] }>(`/journal${start && end ? `?start=${start}&end=${end}` : ''}`),
  journalDay: (day: string) => call<{ entry: JournalEntry | null }>(`/journal/${day}`),
  saveJournal: (day: string, body: string, mood: number | null) =>
    call<{ entry: JournalEntry }>(`/journal/${day}`, json('PUT', { body, mood })),
  deleteJournal: (day: string) => call<{ ok: boolean }>(`/journal/${day}`, json('DELETE')),
  timeline: (limit = 30) => call<{ items: TimelineItem[] }>(`/timeline?limit=${limit}`),

  calendar: (year: number, month: number) => call<CalendarMonth>(`/calendar?year=${year}&month=${month}`),
  agenda: (day: string) => call<Agenda>(`/calendar/agenda/${day}`),
  createEvent: (e: Partial<CalEvent> & { title: string; date: string }) =>
    call<{ event: CalEvent }>('/calendar/events', json('POST', e)),
  updateEvent: (id: string, e: Partial<Omit<CalEvent, 'id' | 'done'>>) =>
    call<{ event: CalEvent }>(`/calendar/events/${id}`, json('PATCH', e)),
  toggleEvent: (id: string) => call<{ event: CalEvent }>(`/calendar/events/${id}/toggle`, json('POST')),
  deleteEvent: (id: string) => call<{ ok: boolean }>(`/calendar/events/${id}`, json('DELETE')),

  jobs: () => call<JobsView>('/jobs'),
  createJob: (d: { company: string; role: string; jd_url?: string; doc_url?: string; notes?: string }) =>
    call<JobsView & { job: Job; state: GameState }>('/jobs', json('POST', d)),
  updateJob: (id: string, d: Record<string, unknown>) =>
    call<JobsView & { job: Job; state: GameState }>(`/jobs/${id}`, json('PATCH', d)),
  deleteJob: (id: string) => call<JobsView>(`/jobs/${id}`, json('DELETE')),

  analytics: (range: 'week' | 'month' | 'quarter') => call<Analytics>(`/analytics?range=${range}`),
}
