# LifeQuest — Gamified Habit Tracker (Pro / tier2)

An RPG-style habit and career-progress system integrated into Career Character
Blueprint. It was reverse-engineered from the standalone *LifeQuest Reluma Mk40*
prototype (a single HTML file persisting to `localStorage`) and re-implemented on
the project's own stack: **FastAPI + PostgreSQL + Next.js**, with the server as the
only source of truth for XP, gold, streaks, bosses and inventory.

- Frontend entry: `/dashboard/tracker` (Hari Ini · Boss · Karakter · Skill · Toko · Jurnal · Kalender · Statistik · Lamaran; sidebar on desktop, tab bar on phones — see §12)
- Backend: `/api/game/*` (all Pro-only except `GET /api/game/access`)
- Game rules / maths: `backend/app/game/`

## 1. Architecture

```
frontend/src/app/dashboard/tracker/    layout.tsx = Pro gate + onboarding, then <TrackerShell/>; one page per tab
frontend/src/components/game/          QuestCard, QuestBoard, QuestDetailModal, BossArena, SkillTree, RewardShop,
                                       CharacterProfile/Equipment/Sprite, CompanionWidget, JournalEditor,
                                       ProductivityCalendar, ProgressDashboard, JobHunt, Hud (LevelBadge,
                                       XPProgressBar, StreakIndicator), RewardModal, Onboarding, ...
frontend/src/lib/game/                 types.ts (API shapes), api.ts (client), lpc.ts (paper-doll), ui.ts
frontend/public/game/                  extracted sprites (see §8)

backend/app/api/routes/game.py         thin HTTP layer: auth, validation, transaction boundary
backend/app/game/
  content.py    static data: quest pool, bosses, modifiers, shop, skills, achievements, ranks
  rewards.py    ** the only place rewards are computed ** (levels, quest reward, crit, streaks, attribute effects)
  bosses.py     boss HP / damage / reward maths (pure)
  tracker.py    tracker lifecycle + row lock, ledger (XP/gold), derived stats, achievements, character, rest days
  quests.py     board assembly, evidence validation, completion, habits CRUD, history
  battles.py    weekly boss battles (service)
  character.py  skill tree, shop, inventory, forge, companion
  journal.py    journal, timeline, calendar
  jobs.py       job-hunt pipeline
  analytics.py  progress reports
  career.py     personalisation from the user's Career Blueprint
  ai_quests.py  AI plan generation (existing Gemini provider) + deterministic fallback
backend/app/models/game.py             new tables; habit_trackers / habit_quests were extended in place
backend/alembic/versions/005_gamification.py
```

### Key decisions

| Decision | Reasoning |
|---|---|
| Replaced the prototype's `localStorage` state with Postgres | Rewards must be server-authoritative. The client only renders what the API returns. |
| Reused `habit_trackers` / `habit_quests` and the existing `tier2` entitlement | No second subscription system; no data loss for existing trackers. |
| Removed `/api/tracker` and its UI; `/api/game` supersedes it | Same features (goal, AI quest plan with fallback, XP/level/streak) with evidence, ledger and anti-farming. The old route file/tests are in git history. |
| Attributes, skill points and levels are **derived** from stored rows | They cannot drift out of sync with the records that justify them. |
| Static catalogue (items, skills, bosses) lives in code, referenced by string id | No seed data to reconcile on deploy. |
| One `SELECT … FOR UPDATE` on the tracker row per mutating request | Serialises a player's reward-bearing requests; unique constraints are the second line of defence. |

## 2. Feature map (reference → implementation)

| Reference feature | Decision |
|---|---|
| Daily quests, custom quests, categories, difficulty, time estimate | **Reimplemented** (`quests.py`). 7 categories = 7 attributes. 5 deterministic pool quests/day + career quests + custom/habit quests. |
| Evidence before claiming | **Preserved & hardened**: min 15 / max 600 chars, ≥3 words, ≥6 distinct chars, not re-usable within 7 days. |
| XP / levels / gold / streak / shield | **Adapted** (`rewards.py`): progressive curve, soft streak landing, rest days, shields. |
| Weekly boss, weakness, modifiers, ultimate | **Reimplemented** (`bosses.py`, `battles.py`). HP follows the player's rhythm (see §4). 7 bosses, 8 weekly modifiers. |
| Elite boss phases (repeat boss rewards) | **Deferred** — conflicts with "defeated bosses cannot be repeatedly rewarded". |
| Character, appearance, equipment | **Reimplemented**; LPC paper-doll rendered client-side to `<canvas>`. |
| Skill tree (5 branches) | **Adapted** to 6 branches (Technical, Communication, Creativity, Leadership, Discipline, Critical Thinking), each linked to an attribute; recommendations come from the user's Blueprint. |
| Shop, inventory, forge ("tempa") | **Reimplemented**; ledger-backed purchase history. |
| Pet | **Adapted**: mood is derived from real activity, lowest state is "Beristirahat" (resting) — never guilt. |
| Journal, activity log | **Reimplemented**: journal entries + merged timeline from stored records. |
| Calendar / agenda | **Reimplemented** (events + historical indicators). Recurring events, ICS import/export: **deferred**. |
| Analytics | **Reimplemented** from stored records only. |
| Job hunt | **Reimplemented** (the main app had none). |
| Finance tracker, CV scanner/credits wallet, audio/music, prestige, quiet mode, backups | **Out of scope / deferred** — not in the integration brief, or covered by the main product (CV). |
| Reading import (`rl-manifest`) | **Replaced** by direct use of the existing Report data (`career.py`), so no import step is needed. |

## 3. Database (migration `005`)

`habit_trackers` gains: `gold, career_xp, streak_shields, character_name, gender, hair_style, hair_color,
skin_tone, preferred_categories, onboarded, timezone, tz_changed_at, last_companion_date`.
`habit_quests` gains: `category, difficulty, minutes, recurrence, weekdays, archived_at`.

New tables (all keyed by `tracker_id → habit_trackers.id ON DELETE CASCADE`):

| Table | Purpose / key constraint |
|---|---|
| `quest_completions` | Evidence + rewards snapshot. **`UNIQUE(tracker_id, quest_key, period_key)`** = exactly-once payout. |
| `reward_transactions` | Append-only XP/gold/career-XP ledger (purchase history reads from here). |
| `inventory_items` | `UNIQUE(tracker_id, item_id)`, `forge_level`, `equipped`. |
| `user_skills`, `user_achievements` | Unique per tracker. |
| `boss_battles` | `UNIQUE(tracker_id, week_key)`, `reward_claimed` makes the defeat reward one-shot. |
| `rest_days`, `journal_entries`, `calendar_events`, `job_applications` | Feature data. |

**Existing data**: columns are added with defaults; nothing is dropped or retyped. Existing trackers keep their
`level`; the flat 100 XP/level curve is replaced by a progressive one, so `xp` is raised to at least the new
threshold of the stored level (never lowered). Players re-enter character creation once (`onboarded=false`).
Verified with a legacy row: 250 XP / level 3 → 260 XP / level 3; `downgrade` → `upgrade` round-trips.

```bash
docker compose exec backend alembic upgrade head
```

## 4. Rules (all in `app/game/rewards.py`, `bosses.py`)

- **Level**: XP to go from level *L* to *L+1* = `100 + 60·(L−1)`. One skill point per level gained.
- **Quest reward**: `base × (1 + 0.004·attribute) × weekly modifier`, ×2 on Critical (12% base, +0.15%/Creativity point,
  doubled in "Minggu Berkah"). The roll is a hash of *(tracker, quest, period)*, so replaying a request can't re-roll.
  Career XP = 60% of XP. Custom quests: `6.5·√minutes × difficulty` (capped 10–75), gold ≈ 42% of XP.
- **Attributes** (+1 per completed quest in the category, + skill gains, cap 100): Fokus → boss damage, Ilmu → XP,
  Sosial → gold, Kreativitas → crit, Produktivitas → ATK, Disiplin → shield capacity, Raga → rest days/week.
  Gear **guard** (armour/boots/helm) also raises shield capacity (+1 per 6).
- **Streak** (counts once per local day): consecutive → +1; missed days covered by declared **rest days** (free,
  1/week, +1 per 50 Raga) or **shields** (max 3 + Disiplin/gear; +1 shield per 7-day milestone; 300 gold) → +1; otherwise
  the run restarts — but runs ≥ 7 that missed ≤ 3 days keep **half** their length. Longest streak is always kept.
- **Boss**: weekly ISO-week rotation; damage `(xp·1.2 + ATK·1.5) × 1.8 (weakness) × 0.5 (custom/plan) × modifier × focus × 1.5 (crit)`.
  HP = `days_left × clamp(avg daily damage of last 14 days, weakest hit, 2× default) × 0.85`. Guarantee (unit-tested for every
  modifier and level): even with no recent activity, one weakest-possible quest per day beats the boss; a single normal quest
  never one-shots a fresh boss. The defeat reward (gold + career XP) is paid once per battle; later damage is recorded only.
- **Anti-farming**: unique-per-period completions; per-day cap on custom/plan quest payouts (4); max 8 active habits;
  evidence must be new; custom quests deal half boss damage; ultimate once/day and gives no XP; job payouts capped at 3/day
  and once per stage; timezone changes limited to once/7 days and cannot move "today" backwards.
- **Timezone**: each player's "today" is computed server-side from their stored timezone (default `Asia/Jakarta`).

## 5. Pro access

`get_pro_user` (`app/core/dependencies.py`) wraps the existing `has_habit_tracker_access` (a paid `tier2` Payment
claimed by the account; rows paid before claim links existed still match by email). Every `/api/game` endpoint except `/access` depends on it → **403 `upgrade_required`**. The frontend
shows `UpgradeScreen` on that response; it is not trusted for authorisation.
`DEV_UNLOCK_HABIT_TRACKER=true` (dev only, existing flag) still bypasses the payment lookup.

## 6. Career personalisation

`career.py` finds the latest *completed* `Submission` for the account's email and its `Report`, then:
- shows the real `character_title`, MBTI type and Human Design type from the submission (no new interpretation);
- reads both stored report shapes. Current (v3) reports supply `career_arenas` (best fit first, with
  `skills_to_develop`) and `daily_quests`; older reports supply `career_recommendations` (with `required_skills`)
  and `action_plan`;
- turns the daily quests or action plan, each career's `first_action`, and its skills into "DARI BLUEPRINT" quests
  (2 per day, deterministic rotation; category chosen by a plain keyword table);
- flags skill-tree branches whose keywords match those skills.
Without a Blueprint everything still works; those extras are simply absent. Onboarding suggests the report's careers as goals.

## 7. API (`/api/game`, JSON, Bearer JWT)

| Method & path | Notes |
|---|---|
| `GET /access` | `{pro, tier}`; never 403 |
| `GET /state`, `GET /content` | profile, progress, streak, attributes, equipped, modifier, career, **world** (camp) · static options |
| `PUT /character` | onboarding & edits (partial); `POST/DELETE /rest-day` |
| `GET /quests` | today's board; `POST /quests/{key}/complete` `{evidence}`; `GET /quests/history`; `POST /quests/generate` |
| `GET/POST /habits`, `PATCH/DELETE /habits/{id}` | custom quests / recurring habits (DELETE = archive) |
| `GET /boss`, `GET /boss/history`, `POST /boss/ultimate` | weekly battle |
| `GET /skills`, `POST /skills/{id}/unlock` | skill tree |
| `GET /shop`, `POST /shop/{id}/buy`, `GET /inventory`, `POST /inventory/{id}/equip\|unequip\|forge`, `GET /purchases` | economy |
| `GET /companion`, `POST /companion/interact`, `GET /achievements` | |
| `GET /journal`, `GET/PUT/DELETE /journal/{date}`, `GET /timeline` | |
| `GET /calendar?year&month`, `GET /calendar/agenda/{date}`, `POST /calendar/events`, `PATCH/DELETE /calendar/events/{id}`, `POST …/toggle` | |
| `GET/POST /jobs`, `PATCH/DELETE /jobs/{id}` | |
| `GET /analytics?range=week\|month\|quarter` | |

Interactive docs (dev): `/api/docs`.

## 8. Assets & attribution

Extracted (not regenerated) from the reference file into `frontend/public/game/` — about 470 KB total:
`lpc/` (43 character/armour/weapon layers + `manifest.json` + `credits.json`), `pets/` (6), `items/` (12 weapon icons),
`bosses/` (12 idle/attack/hurt strips, 4 colourways, tinted per boss), `ui/guide.png`.

- LPC layers: **Liberated Pixel Cup** artists (CC-BY-SA 3.0 / GPL 3.0 / OGA-BY 3.0 per asset). Full authors and licences
  are in `frontend/public/game/lpc/credits.json` and rendered at **/dashboard/tracker/credits**. Derivatives must keep
  attribution and the share-alike terms.
- Camp art (`world/`: camp background, Poro's cart and sprite sheet, Poro's portrait), pets, weapon icons, boss sprites, guide: shipped inside the Reluma prototype; their individual upstream licences are
  **not recorded in that file**. **Action for the owner: confirm provenance/licensing before public launch.**
- No new art was generated (existing assets were sufficient). Items without a sprite (armour/boots/helm) use emoji glyphs
  in lists; the equipped look is drawn from the LPC layers.

## 9. Testing

```bash
docker compose exec backend pytest                   # 100+ tests; uses a separate *_test database
cd frontend && npx tsc --noEmit && npx next build   # type-check / build
```

`backend/tests/test_game_rewards.py` — pure maths (levels, rewards, crit, streaks, bosses, content integrity, career mapping).
`backend/tests/test_game_api.py` — DB-backed API tests: Pro gating on every endpoint, evidence rules, exactly-once and
**concurrent** claims, daily reset (injected clock), streak/rest/shield, habits & limits, user isolation, boss damage/weakness/
defeat-once/rotation, skills, shop/forge/shield cap, companion, journal, calendar, jobs caps, analytics vs stored rows,
achievements, Blueprint personalisation, AI fallback, persistence across login.

## 10. Environment

No new variables. Uses existing `DATABASE_URL`, `ADMIN_SECRET_KEY` (JWT), `GEMINI_API_KEY` (optional — plan generation
falls back to a fixed example plan), `DEV_UNLOCK_HABIT_TRACKER` (dev only).

## 11. Known limitations / next steps

- **Account ↔ Blueprint link is by email and emails are not verified** (same assumption the existing tier2 entitlement
  makes). Someone who registers with another person's email could see that person's career titles/MBTI/HD types and
  recommended careers. Add email verification before relying on this.
- No global API rate limiting (the app has none); abuse is bounded by idempotency, per-day caps and row locking.
- Elite boss phases, recurring/ICS calendar events, prestige, finance tools, audio, and asset licence provenance (§8) are open.
- Item sprites for armour/boots/helm in the shop are glyphs; quest/boss art is reused, not newly generated.
- Frontend has no automated tests (none exist in the repo); verified manually in a browser (desktop + 375 px mobile).
- `next build` previously failed on `/create` (missing Suspense boundary); fixed during the UI pass (see UIUX-ENHANCEMENT.md).

## 12. UI refresh (ReLuma Mk40 "Ringkas" reference)

Frontend-only pass; no API, schema or reward logic changed. Reference material: `ReLuma/` (HTML + Documentation/Source-Kit zips;
the documentation is Indonesian, see its `handoff/01-BLUEPRINT-PRODUK.md` "Tata letak Ringkas").

- `components/game/TrackerShell.tsx` — sidebar (≥ `lg`: hero card, gold/SP, nav grouped Utama / Karier / Dunia / Bantuan) and a
  phone tab bar (Hari Ini · Boss · Karakter · Jurnal · Lainnya sheet). Replaces the old horizontal tab strip.
- `Hud.tsx` — top meter bar with a segmented XP bar; `icons.tsx` — small inline SVG icon set (no new dependency).
- `QuestBoard.tsx` ("Hari Ini") — big done/total count with pips, then quest cards; side column with `TodayWidgets.tsx`
  (`BossMini`, `StatTiles`, `AgendaMini` = next 14 days from `/calendar`, `CareerTeaser`). All values come from existing endpoints.
- `QuestCard.tsx` — category colour strip, XP/gold chips, difficulty pips; `BossArena.tsx` — arena stage, segmented HP, weakness chip.
- Deliberately **not** ported from the reference: the camp/village map, NPCs, Poro dialogue, audio/BGM, finance tracker, CV scanner and
  credit wallet (see §2). Reference state lived in `localStorage`; ours stays server-authoritative.
- `PageHeader.tsx` gives every screen the same icon tile / kicker / title block. Skill tree (branch colour strip + node connector line),
  Shop (rarity-coloured cards, coin icon), Journal (coloured timeline markers), Calendar, Stats (KPI accent tiles) and Job Hunt
  (status-coloured pipeline tiles and cards) were restyled with it. Logic and API calls in those components are unchanged.
- Not restyled: the Character editor and the Onboarding flow keep their previous look inside the new shell.

## 13. Camp (world)

The reference's "camp" scene, first slice: **stage 0 only, Poro and Liora**. Route `/dashboard/tracker/camp`, sidebar item "Camp" (under *Dunia*; on phones it sits in the "Lainnya" sheet).

- **Server-derived, not stored.** `game/world.py` is pure: a stage or NPC opens when whole 24 h periods since `habit_trackers.created_at` ≥ `min_days` **and** total `quest_completions` ≥ `min_quests`. Both inputs only grow, so nothing regresses, and elapsed time is UTC so changing timezone can't speed it up. Result is `state.world` (stage, `next_stage`, NPCs present with position and dialogue, NPCs `arriving` with `hours_left`). No migration and no new table. Tests: `tests/test_world.py` (pure) and one case in `tests/test_game_api.py`.
- **Content is data** in `game/content.py` (`WORLD_STAGES`, `WORLD_NPCS`). Adding a stage or NPC is a row there; positions are percentages of the 3:2 art. Only stage 0 exists, so `next_stage` is `null` and the page says no further stage is available yet.
- **Start date is the tracker's creation date**, which is created lazily on the first `/state` call (before onboarding, if the user opened the tracker first). A dedicated onboarded-at column would be more exact but needs a schema change; not done.
- **Liora is rendered with the player's own LPC layers** (female, braid hair, `c-leather`). The reference's wand layer is not in our manifest, so she has none. Poro uses his own 4×4 sheet (idle row).
- **Frontend**: `components/game/CampScene.tsx` (scene, walking, dialogue), `PoroSprite.tsx`, geometry in `lib/game/world.ts` (walkable polygon, hero start, cart, embers). Walking is cosmetic: click inside the polygon moves the hero (CSS transition, instant under reduced motion), a single idle pose slides rather than animating a walk cycle because we only have the 2-frame idle layers. NPCs are real buttons (keyboard reachable; walking itself is pointer-only). Embers are `motion-safe:` only. "Perbesar" zooms to 130% and centres on the hero.
- **Dialogue is static text** and only states true things (Poro → shop, Liora → quest board). Liora does **not** gate any feature here, unlike the reference where she unlocks advanced screens after 24 h; everything is already available.
- **Map art (frontend)**: the island of the Mk45 prototype. `lib/game/world.ts` holds the geometry, including where Poro and Liora stand on this art: the `x`/`y` in `WORLD_NPCS` still describe the previous art, and an NPC that is not listed in `NPC_SPOTS` uses them. The light follows the player's own clock (`dayPhase`: 05 pagi, 10 siang, 16 senja, 19 malam) and is decoration only. The quest board and the boss gate link to their pages.
- **Not built**: stages 1–13 (village, kingdom), the other 12 NPCs, NPC walk animation, the Today-page camp card, the 90-day journey map, audio. Provenance of the camp art is not recorded in the reference (see §8).
