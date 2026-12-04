// Response shapes for /api/game — mirrors backend/app/game/* (see docs/GAMIFICATION.md).

export type Category =
  | 'focus' | 'discipline' | 'knowledge' | 'creativity' | 'wellbeing' | 'social' | 'productivity'
export type Difficulty = 'easy' | 'normal' | 'hard' | 'epic'
export type Recurrence = 'once' | 'daily' | 'weekdays' | 'weekly'
export type Slot = 'weapon' | 'armor' | 'boots' | 'helm' | 'pet'
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

export interface Rank { rank: string; index: number; min: number; next_rank: string | null; next_min: number | null }

export interface Attribute {
  key: Category; value: number; cap: number; label: string; desc: string; effect: string
}

export interface CareerSummary {
  linked: boolean
  character_title: string | null
  mbti_type: string | null
  hd_type: string | null
  careers: { name: string; skills: string[] }[]
  recommended_branches: { branch: string; reasons: string[] }[]
}

export interface WorldNpc {
  id: string; name: string; role: string; kind: 'cast' | 'lpc'; x: number; y: number
  line: string; action: { label: string; href: string }
  look?: { gender: 'male' | 'female'; hair_style: string; hair_color: string; skin_tone: string; equipped?: Partial<Record<Slot, string>> }
}
export interface World {
  stage: { index: number; id: string; name: string; scene: string }
  next_stage: { name: string; days_left: number; quests_left: number } | null
  days_since_start: number
  quests_done: number
  npcs: WorldNpc[]
  arriving: { id: string; name: string; role: string; hours_left: number; quests_left: number }[]
}

export interface GameState {
  today: string
  week_key: string
  timezone: string
  onboarded: boolean
  character: {
    name: string | null; gender: 'male' | 'female'; hair_style: string; hair_color: string
    skin_tone: string; target_job: string | null; preferred_categories: Category[]
  }
  progress: {
    level: number; xp: number; xp_into_level: number; xp_for_next: number; gold: number; career_xp: number
    rank: Rank; skill_points: number; achievements_unlocked: number; achievements_total: number
  }
  streak: {
    current: number; stored: number; longest: number
    status: 'new' | 'active' | 'pending' | 'protected' | 'resting'
    last_completed_date: string | null; shields: number; shield_cap: number
    rest_days_used: number; rest_days_allowed: number; resting_today: boolean
  }
  attributes: Attribute[]
  stats: { atk: number; guard: number; xp_mult: number; gold_mult: number; boss_dmg_mult: number; crit_chance: number }
  equipped: Partial<Record<Slot, string>>
  modifier: { id: string; name: string; desc: string }
  career: CareerSummary
  world: World
}

export interface Quest {
  key: string; title: string; description: string; category: Category; difficulty: Difficulty
  minutes: number | null; source: 'pool' | 'career' | 'custom' | 'plan'; recurrence: Recurrence
  xp: number; gold: number; crit_chance: number; completed: boolean
  completion: null | { evidence: string; xp: number; gold: number; crit: boolean; boss_damage: number; at: string }
}
export interface Board {
  date: string; quests: Quest[]; done: number; total: number
  modifier: { id: string; name: string; desc: string }
}

export interface BossHit { d: number; q: string; crit: boolean; date: string }
export interface BossInfo {
  id: string; name: string; tag: string; weak: Category; sprite: 'horn' | 'dark' | 'red' | 'blue'
  tint: string; color: string; desc: string; hint: string
}
export interface BossView {
  week_key: string; boss: BossInfo; modifier: { id: string; name: string; desc: string }
  hp: number; hp_max: number; hits: number; damage_total: number; defeated: boolean
  defeated_at: string | null; reward: { gold: number; career_xp: number } | null; log: BossHit[]
  player_atk: number; days_left: number; ultimate: { damage: number; available: boolean }
}
export interface BossHistoryItem {
  week_key: string; boss_name: string; tag: string; defeated: boolean; hp: number; hp_max: number
  hits: number; damage_total: number; reward: { gold: number; career_xp: number } | null
}
export interface BossOutcome {
  hit: boolean; damage?: number; hp: number; hp_max: number; defeated: boolean; just_defeated: boolean
  reward: { gold: number; career_xp: number } | null
}

export interface AchievementRef { id: string; name: string; glyph: string }
export interface CompleteResult {
  duplicate: boolean; quest_key?: string; title?: string; category?: Category
  xp: number; gold: number; career_xp: number; crit: boolean; boss_damage: number
  leveled_up: boolean; level?: number; ranked_up: boolean; rank?: string
  streak: null | { current: number; advanced: boolean; shield_used: number; softened: boolean; shield_earned: boolean }
  boss: BossOutcome | null; achievements: AchievementRef[]; achievement_gold?: number
  skill_point_gained?: boolean; state?: GameState
}

export interface Habit {
  id: string; key: string; title: string; description: string; category: Category; difficulty: Difficulty
  minutes: number | null; recurrence: Recurrence; source: string; weekdays: number[]
  completions_30d: number; created_at: string
}
export interface HabitInput {
  title: string; description?: string; category: Category; difficulty: Difficulty; minutes: number
  recurrence: Recurrence; weekdays?: number[]
}

export interface HistoryItem {
  id: string; quest_key: string; title: string; category: Category; source: string; difficulty: Difficulty
  minutes: number | null; date: string; evidence: string; xp: number; gold: number; boss_damage: number
  crit: boolean; at: string
}

export interface SkillNode {
  id: string; name: string; tier: number; cost: number; gain: number
  state: 'have' | 'ready' | 'wait' | 'locked'; requires: string[]; desc: string
}
export interface SkillBranch {
  id: string; name: string; color: string; attribute: Category; attribute_label: string
  attribute_value: number; recommended: boolean; recommended_reasons: string[]; nodes: SkillNode[]
}
export interface SkillTreeView { skill_points: number; earned: number; spent: number; branches: SkillBranch[] }

export interface ShopItem {
  id: string; name: string; slot: Slot | null; price: number; atk: number; guard: number; desc: string
  icon: string | null; rarity: Rarity; owned: boolean; equipped: boolean; affordable: boolean
  forge_level: number; forge_next_cost: number | null; forge_max: number; total_atk: number; total_guard: number
}
export interface ShopView {
  gold: number; items: ShopItem[]
  shield: { id: string; name: string; price: number; desc: string; owned: number; cap: number; affordable: boolean }
}
export interface InventoryView { gold: number; shields: number; items: ShopItem[] }
export interface Purchase { id: string; kind: 'shop' | 'forge'; item_id: string; name: string; gold: number; balance_after: number; at: string }

export interface CompanionView {
  has_companion: boolean; owned: ShopItem[]; pet: ShopItem | null
  mood: { id: 'resting' | 'calm' | 'joyful'; label: string; color: string } | null
  line: string | null; score: number; reasons: string[]; interacted_today: boolean; interact_gold: number
  gold_gained?: number
}

export interface JournalEntry { date: string; mood: number | null; body: string; updated_at: string | null }
export interface TimelineItem {
  type: 'quest' | 'journal' | 'boss' | 'achievement' | 'job'; at: string; date: string; title: string
  detail?: string; category?: Category; xp?: number; gold?: number; crit?: boolean; mood?: number | null
}

export interface CalEvent {
  id: string; title: string; kind: string; date: string; start_time: string | null; end_time: string | null
  notes: string | null; quest_key: string | null; done: boolean
}
export interface CalendarMonth {
  year: number; month: number; today: string
  days: Record<string, { quests: number; journal: boolean; rest: boolean }>; events: CalEvent[]
}
export interface Agenda {
  date: string; events: CalEvent[]; journal: JournalEntry | null
  quests: { title: string; category: Category; xp: number; evidence: string }[]
}

export type JobStatus = 'applied' | 'interview' | 'offer' | 'rejected'
export interface Job {
  id: string; company: string; role: string; status: JobStatus; applied_on: string; jd_url: string | null
  doc_url: string | null; notes: string | null; interview_at: string | null
  history: { status: JobStatus; at: string }[]; needs_follow_up: boolean
}
export interface JobsView { counts: Record<JobStatus, number>; jobs: Job[]; rewards: Record<string, number> }

export interface Analytics {
  range: 'week' | 'month' | 'quarter'; start: string; end: string; days: number
  series: { date: string; quests: number; xp: number; gold: number; cumulative_xp: number; journal: boolean }[]
  totals: { quests: number; xp: number; gold: number; active_days: number; journal_days: number; target_adherence: number; daily_target: number }
  previous: { quests: number; xp: number; gold: number; active_days: number }
  delta: { quests: number; xp: number; gold: number; active_days: number }
  categories: { category: Category; label: string; count: number; share: number }[]
  weekly: { week_start: string; quests: number; xp: number; gold: number; active_days: number }[]
  streak: { current: number; longest: number }
  attributes: { key: Category; label: string; value: number }[]
  bosses: { defeated: number; fought: number }
  level: { level: number; xp: number; xp_into_level: number; xp_for_next: number }
  has_data: boolean
}

export interface Achievement {
  id: string; name: string; desc: string; glyph: string; target: number; progress: number
  unlocked: boolean; unlocked_at: string | null
}

export interface GameContent {
  categories: (Pick<Attribute, 'label' | 'desc' | 'effect'> & { key: Category })[]
  difficulties: Record<Difficulty, { label: string; mult: number }>
  appearance: { genders: string[]; hair_styles: Record<string, string[]>; hair_colors: string[]; skin_tones: string[] }
  jobs: string[]; event_kinds: string[]; job_statuses: JobStatus[]
  limits: { max_active_habits: number; max_rewarded_habits_per_day: number }
  bosses: BossInfo[]
}

export interface CharacterInput {
  character_name?: string; target_job?: string; gender?: string; hair_style?: string; hair_color?: string
  skin_tone?: string; preferred_categories?: Category[]; timezone?: string
}
