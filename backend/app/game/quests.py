"""
Quest management and completion.

The board for a given local day is assembled server-side from three sources:
  * the deterministic daily pool (content.QUEST_POOL),
  * quests derived from the player's own Career Blueprint (career.py),
  * the player's habits / custom quests (habit_quests rows).

Completion is the only way to earn quest rewards. It requires written
evidence, is idempotent per (quest, period) via a database unique constraint,
and every number paid out is computed here through rewards.py.
"""
from __future__ import annotations

import re
from datetime import date, timedelta
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import battles, bosses, career, rewards, tracker as tr
from app.game import content as C
from app.game.rewards import QuestSpec
from app.models.game import QuestCompletion
from app.models.habit_quest import HabitQuest
from app.models.habit_tracker import HabitTracker

EVIDENCE_MIN = 15
EVIDENCE_MAX = 600


# ── Spec construction ────────────────────────────────────────────────────────
def _pool_spec(q: dict) -> QuestSpec:
    return QuestSpec(
        key=f"pool:{q['id']}", title=q["title"], description=q["description"], category=q["category"],
        difficulty=_difficulty_from_xp(q["xp"]), minutes=q["minutes"] or None,
        base_xp=q["xp"], base_gold=q["gold"], source="pool",
    )


def _difficulty_from_xp(xp: int) -> str:
    return "easy" if xp <= 25 else "normal" if xp <= 35 else "hard" if xp <= 40 else "epic"


def habit_spec(hq: HabitQuest) -> QuestSpec:
    # legacy "example"/"generated" plan quests keep their stored xp_reward as the base
    source = "custom" if hq.source == "custom" else "plan"
    return QuestSpec(
        key=f"hq:{hq.id}", title=hq.title, description=hq.description, category=hq.category,
        difficulty=hq.difficulty, minutes=hq.minutes, base_xp=hq.xp_reward,
        base_gold=round(hq.xp_reward * 0.42), source=source, recurrence=hq.recurrence,
    )


def daily_pool(day: date, preferred: list[str]) -> list[QuestSpec]:
    """Five pool quests for `day`, stable across reloads (pure function of
    the date + the player's preferred categories). Two categories rest each
    day, preferring ones the player did *not* mark as preferred."""
    n = day.toordinal()
    order = list(C.CATEGORIES)
    others = [c for c in order if c not in preferred] or order
    rest: list[str] = []
    for off in (0, 3):
        pick = others[(n + off) % len(others)]
        if pick in rest:
            pick = next(c for c in order if c not in rest)
        rest.append(pick)
    out: list[QuestSpec] = []
    for ci, cat in enumerate(order):
        if cat in rest:
            continue
        cands = [q for q in C.QUEST_POOL if q["category"] == cat]
        if cands:
            out.append(_pool_spec(cands[(n + ci * 2) % len(cands)]))
    return out[: C.DAILY_BOARD_SIZE]


def daily_career(specs: list[QuestSpec], day: date) -> list[QuestSpec]:
    if not specs:
        return []
    n = day.toordinal()
    picks, i = [], 0
    while len(picks) < min(C.DAILY_CAREER_QUESTS, len(specs)):
        s = specs[(n + i * 3) % len(specs)]
        if s not in picks:
            picks.append(s)
        i += 1
        if i > len(specs) * 2:
            break
    return picks


def period_key(spec: QuestSpec, day: date) -> str:
    if spec.recurrence == "weekly":
        return bosses.week_key(day)
    if spec.recurrence == "once":
        return "once"
    return day.isoformat()


def habit_due(hq: HabitQuest, day: date) -> bool:
    if hq.status != "active" or hq.archived_at is not None:
        return False
    if hq.recurrence in ("once", "daily", "weekly"):
        return True
    if hq.recurrence == "weekdays":
        days = {int(x) for x in (hq.weekdays or "").split(",") if x.strip().isdigit()}
        return day.weekday() in days
    return False


async def _active_habits(db: AsyncSession, tracker_id) -> list[HabitQuest]:
    return list(await db.scalars(
        select(HabitQuest).where(HabitQuest.tracker_id == tracker_id, HabitQuest.status == "active",
                                 HabitQuest.archived_at.is_(None)).order_by(HabitQuest.created_at)))


async def resolve_specs(db: AsyncSession, tracker: HabitTracker, career_profile: dict | None,
                        day: date) -> list[QuestSpec]:
    specs = daily_pool(day, list(tracker.preferred_categories or []))
    specs += daily_career(career.quest_specs(career_profile), day)
    for hq in await _active_habits(db, tracker.id):
        if habit_due(hq, day):
            specs.append(habit_spec(hq))
    return specs


async def find_spec(db: AsyncSession, tracker: HabitTracker, career_profile: dict | None,
                    quest_key: str, day: date) -> QuestSpec | None:
    for spec in await resolve_specs(db, tracker, career_profile, day):
        if spec.key == quest_key:
            return spec
    return None


# ── Board view ───────────────────────────────────────────────────────────────
def _quest_view(spec: QuestSpec, done: QuestCompletion | None, attrs: dict, modifier: dict,
                chance: float) -> dict:
    preview = rewards.compute_quest_reward(spec, attrs, modifier, crit=False)
    return {
        "key": spec.key, "title": spec.title, "description": spec.description,
        "category": spec.category, "difficulty": spec.difficulty, "minutes": spec.minutes,
        "source": spec.source, "recurrence": spec.recurrence,
        "xp": preview.xp, "gold": preview.gold, "crit_chance": round(chance, 3),
        "completed": done is not None,
        "completion": None if done is None else {
            "evidence": done.evidence, "xp": done.xp_awarded, "gold": done.gold_awarded,
            "crit": done.crit, "boss_damage": done.boss_damage, "at": done.created_at.isoformat(),
        },
    }


async def build_board(db: AsyncSession, tracker: HabitTracker, career_profile: dict | None) -> dict:
    day = tr.local_today(tracker)
    specs = await resolve_specs(db, tracker, career_profile, day)
    attrs = await tr.attributes_of(db, tracker.id)
    modifier = rewards.modifier_for_week(bosses.week_key(day))
    chance = rewards.crit_chance(attrs, modifier)
    keys = [s.key for s in specs]
    done_rows = {
        (c.quest_key, c.period_key): c
        for c in await db.scalars(select(QuestCompletion).where(
            QuestCompletion.tracker_id == tracker.id, QuestCompletion.quest_key.in_(keys),
            QuestCompletion.local_date >= day - timedelta(days=7)))
    } if keys else {}
    quests = [_quest_view(s, done_rows.get((s.key, period_key(s, day))), attrs, modifier, chance) for s in specs]
    return {
        "date": day.isoformat(),
        "quests": quests,
        "done": sum(1 for q in quests if q["completed"]),
        "total": len(quests),
        "modifier": {k: modifier[k] for k in ("id", "name", "desc")},
    }


# ── Evidence validation ──────────────────────────────────────────────────────
def normalise_evidence(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


def validate_evidence(text: str) -> str:
    """Reject empty / throw-away evidence. This is a speed-bump against
    click-through farming, not content moderation."""
    ev = normalise_evidence(text)
    if len(ev) < EVIDENCE_MIN:
        raise HTTPException(422, f"Tulis bukti minimal {EVIDENCE_MIN} karakter: apa yang benar-benar kamu kerjakan?")
    if len(ev) > EVIDENCE_MAX:
        raise HTTPException(422, f"Bukti maksimal {EVIDENCE_MAX} karakter.")
    words = ev.split(" ")
    if len(words) < 3 or len(set(ev.lower())) < 6:
        raise HTTPException(422, "Bukti terlalu singkat atau berulang. Ceritakan dengan beberapa kata yang nyata.")
    return ev


# ── Completion ───────────────────────────────────────────────────────────────
async def complete_quest(db: AsyncSession, tracker: HabitTracker, career_profile: dict | None,
                         quest_key: str, evidence: str) -> dict:
    """Claim one quest. The caller must already hold `lock_tracker()`.

    Returns the reward breakdown. A repeated claim returns
    `{"duplicate": True}` with zero rewards and changes nothing.
    """
    day = tr.local_today(tracker)
    spec = await find_spec(db, tracker, career_profile, quest_key, day)
    if spec is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quest tidak ditemukan atau tidak tersedia hari ini.")
    ev = validate_evidence(evidence)
    pkey = period_key(spec, day)

    already = await db.scalar(select(QuestCompletion.id).where(
        QuestCompletion.tracker_id == tracker.id, QuestCompletion.quest_key == spec.key,
        QuestCompletion.period_key == pkey))
    if already is not None:
        return _duplicate()

    # evidence must be genuinely new — copy/pasting one line across quests is farming
    week_ago = day - timedelta(days=7)
    recent = await db.scalars(select(QuestCompletion.evidence).where(
        QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date >= week_ago))
    if any(normalise_evidence(e).lower() == ev.lower() for e in recent):
        raise HTTPException(422, "Bukti ini sama dengan yang pernah kamu tulis. Ceritakan hal yang baru.")

    if spec.counts_as_custom:
        paid_today = await db.scalar(select(func.count()).where(
            QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date == day,
            QuestCompletion.source.in_(("custom", "plan")))) or 0
        if paid_today >= C.MAX_REWARDED_HABITS_PER_DAY:
            raise HTTPException(429, f"Maksimal {C.MAX_REWARDED_HABITS_PER_DAY} quest buatan sendiri yang memberi hadiah per hari.")

    attrs = await tr.attributes_of(db, tracker.id)
    inventory = await tr.inventory_of(db, tracker.id)
    gear = tr.gear_totals(inventory)
    week = bosses.week_key(day)
    modifier = rewards.modifier_for_week(week)
    chance = rewards.crit_chance(attrs, modifier)
    crit = rewards.crit_roll(f"{tracker.id}|{spec.key}|{pkey}", chance)
    reward = rewards.compute_quest_reward(spec, attrs, modifier, crit)

    battle = await battles.ensure_battle(db, tracker, day)
    atk = rewards.player_atk(tracker.level, gear["atk"], attrs)
    dmg = bosses.boss_damage(
        spec.base_xp, atk, spec.category, C.BOSS_BY_ID[battle.boss_id], spec.counts_as_custom, modifier,
        rewards.attribute_effects(attrs)["boss_dmg_mult"], crit)

    # Atomic claim: the unique constraint (not the SELECT above) is what
    # actually guarantees exactly-once payout under concurrency.
    inserted = await db.scalar(
        pg_insert(QuestCompletion).values(
            tracker_id=tracker.id, quest_key=spec.key, period_key=pkey, local_date=day, title=spec.title,
            category=spec.category, source=spec.source, difficulty=spec.difficulty, minutes=spec.minutes,
            evidence=ev, xp_awarded=reward.xp, gold_awarded=reward.gold, career_xp=reward.career_xp,
            boss_damage=dmg, crit=crit)
        .on_conflict_do_nothing(constraint="uq_completion_once_per_period")
        .returning(QuestCompletion.id))
    if inserted is None:
        return _duplicate()

    old_rank = rewards.rank_index(tracker.career_xp)
    leveled = tr.grant_xp(db, tracker, reward.xp, kind="quest", ref=spec.key)
    tr.grant_gold(db, tracker, reward.gold, kind="quest", ref=spec.key, note=spec.title)
    tr.grant_career_xp(db, tracker, reward.career_xp, kind="quest", ref=spec.key)
    ranked_up = rewards.rank_index(tracker.career_xp) > old_rank

    streak_info = await _advance_streak(db, tracker, day)
    boss_info = await battles.apply_damage(db, tracker, battle, dmg, spec.title, crit, day)

    if spec.recurrence == "once" and spec.key.startswith("hq:"):
        hq = await db.get(HabitQuest, UUID(spec.key.split(":", 1)[1]))
        if hq is not None and hq.tracker_id == tracker.id:
            hq.status, hq.completed_at = "completed", tr.utcnow()

    await db.flush()
    achievements = await tr.evaluate_achievements(db, tracker)
    return {
        "duplicate": False, "quest_key": spec.key, "title": spec.title, "category": spec.category,
        "xp": reward.xp, "gold": reward.gold, "career_xp": reward.career_xp, "crit": crit,
        "boss_damage": dmg, "leveled_up": leveled, "level": tracker.level, "ranked_up": ranked_up,
        "rank": rewards.rank_of(tracker.career_xp)["rank"], "streak": streak_info, "boss": boss_info,
        "achievements": [{"id": a["id"], "name": a["name"], "glyph": a["glyph"]} for a in achievements],
        "achievement_gold": C.ACHIEVEMENT_GOLD * len(achievements),
        "skill_point_gained": leveled,
    }


def _duplicate() -> dict:
    return {"duplicate": True, "xp": 0, "gold": 0, "career_xp": 0, "crit": False, "boss_damage": 0,
            "leveled_up": False, "ranked_up": False, "streak": None, "boss": None, "achievements": []}


async def _advance_streak(db: AsyncSession, tracker: HabitTracker, day: date) -> dict:
    """Streak counts once per local day — on the day's first completion."""
    if tracker.last_completed_date == day:
        return {"current": tracker.current_streak, "advanced": False, "shield_used": 0, "softened": False,
                "shield_earned": False}
    rest = await tr.rest_days_of(db, tracker.id)
    res = rewards.update_streak(tracker.last_completed_date, day, tracker.current_streak, tracker.streak_shields, rest)
    tracker.current_streak = res.streak
    tracker.streak_shields = res.shields
    tracker.last_completed_date = day
    tracker.longest_streak = max(tracker.longest_streak, res.streak)
    earned = False
    if res.streak > 0 and res.streak % 7 == 0:  # every full week earns a shield, up to the cap
        attrs = await tr.attributes_of(db, tracker.id)
        cap = rewards.shield_cap(attrs, tr.gear_totals(await tr.inventory_of(db, tracker.id))["guard"])
        if tracker.streak_shields < cap:
            tracker.streak_shields += 1
            earned = True
    return {"current": res.streak, "advanced": True, "shield_used": res.shields_used,
            "softened": res.softened, "shield_earned": earned}


# ── Habit CRUD ───────────────────────────────────────────────────────────────
def _normalise_weekdays(recurrence: str, weekdays: list[int] | None) -> str | None:
    if recurrence != "weekdays":
        return None
    days = sorted({d for d in (weekdays or []) if 0 <= d <= 6})
    if not days:
        raise HTTPException(422, "Pilih minimal satu hari untuk jadwal mingguan.")
    return ",".join(str(d) for d in days)


async def create_habit(db: AsyncSession, tracker: HabitTracker, data) -> HabitQuest:
    active = await _active_habits(db, tracker.id)
    if len(active) >= C.MAX_ACTIVE_HABITS:
        raise HTTPException(409, f"Maksimal {C.MAX_ACTIVE_HABITS} quest/kebiasaan aktif. Arsipkan satu dulu.")
    xp, _ = rewards.custom_quest_xp(data.minutes, data.difficulty)
    hq = HabitQuest(
        tracker_id=tracker.id, title=data.title, description=data.description or f"Quest buatanmu sendiri · target {data.minutes} menit.",
        time_estimate=f"{data.minutes} MENIT", xp_reward=xp, status="active", source="custom",
        category=data.category, difficulty=data.difficulty, minutes=data.minutes,
        recurrence=data.recurrence, weekdays=_normalise_weekdays(data.recurrence, data.weekdays),
    )
    db.add(hq)
    await db.flush()
    return hq


async def update_habit(db: AsyncSession, tracker: HabitTracker, habit_id, data) -> HabitQuest:
    hq = await _owned_habit(db, tracker, habit_id)
    fields = data.model_dump(exclude_unset=True)
    for k in ("title", "description", "category", "difficulty", "minutes", "recurrence"):
        if k in fields and fields[k] is not None:
            setattr(hq, k, fields[k])
    if "weekdays" in fields or "recurrence" in fields:
        hq.weekdays = _normalise_weekdays(hq.recurrence, fields.get("weekdays") if "weekdays" in fields else
                                          [int(x) for x in (hq.weekdays or "").split(",") if x.strip().isdigit()])
    if hq.minutes:
        hq.xp_reward, _ = rewards.custom_quest_xp(hq.minutes, hq.difficulty)
        hq.time_estimate = f"{hq.minutes} MENIT"
    await db.flush()
    return hq


async def archive_habit(db: AsyncSession, tracker: HabitTracker, habit_id) -> None:
    hq = await _owned_habit(db, tracker, habit_id)
    hq.status, hq.archived_at = "archived", tr.utcnow()  # completion history is untouched
    await db.flush()


async def _owned_habit(db: AsyncSession, tracker: HabitTracker, habit_id) -> HabitQuest:
    hq = await db.scalar(select(HabitQuest).where(HabitQuest.id == habit_id, HabitQuest.tracker_id == tracker.id))
    if hq is None or hq.archived_at is not None:
        raise HTTPException(404, "Kebiasaan tidak ditemukan.")
    return hq


async def list_habits(db: AsyncSession, tracker: HabitTracker) -> list[dict]:
    """Habits with their completion frequency over the last 30 days."""
    day = tr.local_today(tracker)
    habits = await _active_habits(db, tracker.id)
    since = day - timedelta(days=29)
    rows = await db.execute(
        select(QuestCompletion.quest_key, func.count()).where(
            QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date >= since,
            QuestCompletion.quest_key.like("hq:%")).group_by(QuestCompletion.quest_key))
    counts = dict(rows.all())
    out = []
    for hq in habits:
        spec = habit_spec(hq)
        out.append({
            "id": str(hq.id), "key": spec.key, "title": hq.title, "description": hq.description,
            "category": hq.category, "difficulty": hq.difficulty, "minutes": hq.minutes,
            "recurrence": hq.recurrence, "source": hq.source,
            "weekdays": [int(x) for x in (hq.weekdays or "").split(",") if x.strip().isdigit()],
            "completions_30d": counts.get(spec.key, 0), "created_at": hq.created_at.isoformat(),
        })
    return out


# ── History ──────────────────────────────────────────────────────────────────
async def history(db: AsyncSession, tracker: HabitTracker, limit: int, offset: int) -> list[dict]:
    rows = await db.scalars(
        select(QuestCompletion).where(QuestCompletion.tracker_id == tracker.id)
        .order_by(QuestCompletion.created_at.desc()).limit(limit).offset(offset))
    return [{
        "id": str(c.id), "quest_key": c.quest_key, "title": c.title, "category": c.category, "source": c.source,
        "difficulty": c.difficulty, "minutes": c.minutes, "date": c.local_date.isoformat(), "evidence": c.evidence,
        "xp": c.xp_awarded, "gold": c.gold_awarded, "boss_damage": c.boss_damage, "crit": c.crit,
        "at": c.created_at.isoformat(),
    } for c in rows]
