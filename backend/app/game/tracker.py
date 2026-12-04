"""
Tracker lifecycle, ledger, derived stats and the profile/"state" view.

Every mutating operation in app/game/* starts with `lock_tracker()` — a
`SELECT ... FOR UPDATE` on the caller's tracker row — which serialises that
player's reward-bearing requests. Combined with the unique constraints on
quest_completions / inventory_items / user_skills, a repeated or concurrent
request can never double-issue XP, gold, items or skill points.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import bosses, career, rewards, world
from app.game import content as C
from app.models.game import (
    InventoryItem, QuestCompletion, RestDay, RewardTransaction, UserAchievement, UserSkill,
    JournalEntry, JobApplication, BossBattle,
)
from app.models.habit_tracker import HabitTracker
from app.models.user import User


def utcnow() -> datetime:
    """Single clock for the whole game layer — tests monkeypatch this."""
    return datetime.now(timezone.utc)


def _zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo(C.DEFAULT_TIMEZONE)


def local_today(tracker: HabitTracker) -> date:
    return utcnow().astimezone(_zone(tracker.timezone)).date()


# ── Acquisition ──────────────────────────────────────────────────────────────
async def lock_tracker(db: AsyncSession, user: User) -> HabitTracker:
    """Fetch (lazily creating) the caller's tracker row, locked for update."""
    q = select(HabitTracker).where(HabitTracker.user_id == user.id).with_for_update()
    tracker = await db.scalar(q)
    if tracker is None:
        db.add(HabitTracker(user_id=user.id, timezone=C.DEFAULT_TIMEZONE))
        try:
            await db.flush()
        except IntegrityError:  # concurrent first request created it
            await db.rollback()
        tracker = await db.scalar(q)
    return tracker


async def read_tracker(db: AsyncSession, user: User) -> HabitTracker:
    """Unlocked fetch for read-only endpoints (still lazily creates)."""
    tracker = await db.scalar(select(HabitTracker).where(HabitTracker.user_id == user.id))
    if tracker is None:
        tracker = await lock_tracker(db, user)
        await db.commit()
    return tracker


# ── Ledger & balances ────────────────────────────────────────────────────────
def record(db: AsyncSession, tracker: HabitTracker, *, kind: str, currency: str, amount: int,
           balance_after: int | None, ref: str | None = None, note: str | None = None) -> None:
    db.add(RewardTransaction(
        tracker_id=tracker.id, kind=kind, currency=currency, amount=amount,
        balance_after=balance_after, ref=ref, note=(note or None) and note[:200],
    ))


def grant_gold(db, tracker: HabitTracker, amount: int, *, kind: str, ref: str | None = None,
               note: str | None = None) -> None:
    if amount <= 0:
        return
    tracker.gold += amount
    record(db, tracker, kind=kind, currency="gold", amount=amount, balance_after=tracker.gold, ref=ref, note=note)


def spend_gold(db, tracker: HabitTracker, amount: int, *, kind: str, ref: str | None = None,
               note: str | None = None) -> None:
    if amount < 0 or tracker.gold < amount:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Gold tidak cukup.")
    tracker.gold -= amount
    record(db, tracker, kind=kind, currency="gold", amount=-amount, balance_after=tracker.gold, ref=ref, note=note)


def grant_career_xp(db, tracker: HabitTracker, amount: int, *, kind: str, ref: str | None = None) -> None:
    if amount <= 0:
        return
    tracker.career_xp += amount
    record(db, tracker, kind=kind, currency="career_xp", amount=amount, balance_after=tracker.career_xp, ref=ref)


def grant_xp(db, tracker: HabitTracker, amount: int, *, kind: str, ref: str | None = None) -> bool:
    """Add XP, advance the level, log it. Returns True on level-up."""
    if amount <= 0:
        return False
    tracker.xp += amount
    record(db, tracker, kind=kind, currency="xp", amount=amount, balance_after=tracker.xp, ref=ref)
    new_level = max(tracker.level, rewards.level_from_xp(tracker.xp))
    leveled = new_level > tracker.level
    tracker.level = new_level
    return leveled


# ── Derived stats ────────────────────────────────────────────────────────────
async def attributes_of(db: AsyncSession, tracker_id) -> dict[str, int]:
    """Attributes are *derived* from stored records (never a client number):
    one point per completed quest in the category, plus unlocked skill gains,
    capped at ATTRIBUTE_CAP."""
    rows = await db.execute(
        select(QuestCompletion.category, func.count()).where(QuestCompletion.tracker_id == tracker_id)
        .group_by(QuestCompletion.category)
    )
    attrs: dict[str, int] = defaultdict(int, {c: n for c, n in rows.all()})
    skill_rows = await db.scalars(select(UserSkill.skill_id).where(UserSkill.tracker_id == tracker_id))
    for sid in skill_rows:
        skill = C.SKILL_BY_ID.get(sid)
        if skill:
            attrs[skill["attribute"]] += skill["gain"]
    return {c: min(C.ATTRIBUTE_CAP, attrs.get(c, 0)) for c in C.CATEGORIES}


async def inventory_of(db: AsyncSession, tracker_id) -> list[InventoryItem]:
    return list(await db.scalars(select(InventoryItem).where(InventoryItem.tracker_id == tracker_id)))


def gear_totals(inventory: list[InventoryItem]) -> dict:
    """Equipped gear → total ATK / guard. Forging adds +1 ATK (weapon) or
    +1 guard (any other slot) per level."""
    atk = guard = 0
    equipped: dict[str, str] = {}
    for inv in inventory:
        item = C.SHOP_BY_ID.get(inv.item_id)
        if not item or not inv.equipped or not item["slot"]:
            continue
        equipped[item["slot"]] = inv.item_id
        if item["slot"] == "pet":
            continue
        atk += item["atk"] + (inv.forge_level if item["slot"] == "weapon" else 0)
        guard += item["guard"] + (inv.forge_level if item["slot"] != "weapon" else 0)
    return {"atk": atk, "guard": guard, "equipped": equipped}


async def skill_points(db: AsyncSession, tracker: HabitTracker) -> dict:
    """SP are derived: 1 per level gained, minus the cost of unlocked nodes."""
    ids = list(await db.scalars(select(UserSkill.skill_id).where(UserSkill.tracker_id == tracker.id)))
    spent = sum(C.SKILL_BY_ID[i]["cost"] for i in ids if i in C.SKILL_BY_ID)
    earned = max(0, tracker.level - 1)
    return {"earned": earned, "spent": spent, "available": max(0, earned - spent), "unlocked": ids}


async def rest_days_of(db: AsyncSession, tracker_id) -> set[date]:
    return set(await db.scalars(select(RestDay.day).where(RestDay.tracker_id == tracker_id)))


def _week_bounds(d: date) -> tuple[date, date]:
    start = d - timedelta(days=d.weekday())
    return start, start + timedelta(days=6)


async def rest_days_this_week(db: AsyncSession, tracker_id, today: date) -> int:
    start, end = _week_bounds(today)
    return await db.scalar(
        select(func.count()).where(RestDay.tracker_id == tracker_id, RestDay.day >= start, RestDay.day <= end)
    ) or 0


# ── Achievements ─────────────────────────────────────────────────────────────
async def achievement_stats(db: AsyncSession, tracker: HabitTracker, attrs: dict, inventory: list) -> dict:
    count = lambda *where: select(func.count()).where(*where)  # noqa: E731
    tid = tracker.id
    return {
        "quests": await db.scalar(count(QuestCompletion.tracker_id == tid)) or 0,
        "crits": await db.scalar(count(QuestCompletion.tracker_id == tid, QuestCompletion.crit.is_(True))) or 0,
        "bosses": await db.scalar(count(BossBattle.tracker_id == tid, BossBattle.defeated.is_(True))) or 0,
        "best_streak": tracker.longest_streak,
        "level": tracker.level,
        "rank_index": rewards.rank_index(tracker.career_xp),
        "max_attribute": max(attrs.values()) if attrs else 0,
        "skills": await db.scalar(count(UserSkill.tracker_id == tid)) or 0,
        "items": len([i for i in inventory if i.item_id != C.SHIELD_ITEM_ID]),
        "max_forge": max([i.forge_level for i in inventory], default=0),
        "journal": await db.scalar(count(JournalEntry.tracker_id == tid)) or 0,
        "jobs": await db.scalar(count(JobApplication.tracker_id == tid)) or 0,
        "job_interviews": await db.scalar(count(JobApplication.tracker_id == tid, JobApplication.history.contains([{"status": "interview"}]))) or 0,
        "job_offers": await db.scalar(count(JobApplication.tracker_id == tid, JobApplication.history.contains([{"status": "offer"}]))) or 0,
        "gold_earned": await db.scalar(
            select(func.coalesce(func.sum(RewardTransaction.amount), 0)).where(
                RewardTransaction.tracker_id == tid, RewardTransaction.currency == "gold",
                RewardTransaction.amount > 0)
        ) or 0,
    }


async def evaluate_achievements(db: AsyncSession, tracker: HabitTracker) -> list[dict]:
    """Unlock every achievement whose target is now met; one-time gold each.

    Safe to call after any mutation: unlocked rows are unique per
    (tracker, achievement) so nothing can be awarded twice.
    """
    attrs = await attributes_of(db, tracker.id)
    inventory = await inventory_of(db, tracker.id)
    stats = await achievement_stats(db, tracker, attrs, inventory)
    have = set(await db.scalars(select(UserAchievement.achievement_id).where(UserAchievement.tracker_id == tracker.id)))
    newly: list[dict] = []
    for ach in C.ACHIEVEMENTS:
        if ach["id"] in have or stats.get(ach["stat"], 0) < ach["target"]:
            continue
        db.add(UserAchievement(tracker_id=tracker.id, achievement_id=ach["id"]))
        grant_gold(db, tracker, C.ACHIEVEMENT_GOLD, kind="achievement", ref=ach["id"], note=ach["name"])
        newly.append(ach)
    if newly:
        await db.flush()
    return newly


# ── State view ───────────────────────────────────────────────────────────────
async def build_state(db: AsyncSession, tracker: HabitTracker, career_profile: dict | None) -> dict:
    today = local_today(tracker)
    attrs = await attributes_of(db, tracker.id)
    inventory = await inventory_of(db, tracker.id)
    gear = gear_totals(inventory)
    sp = await skill_points(db, tracker)
    rest_set = await rest_days_of(db, tracker.id)
    effects = rewards.attribute_effects(attrs)
    cap = rewards.shield_cap(attrs, gear["guard"])
    rest_allow = rewards.rest_allowance(attrs)
    rest_used = await rest_days_this_week(db, tracker.id, today)
    s_status, s_display = rewards.streak_status(
        tracker.last_completed_date, today, tracker.current_streak, tracker.streak_shields, rest_set)
    level, into, need = rewards.level_progress(tracker.xp)
    level = max(level, tracker.level)
    week = bosses.week_key(today)
    modifier = rewards.modifier_for_week(week)
    unlocked_ach = set(await db.scalars(select(UserAchievement.achievement_id).where(UserAchievement.tracker_id == tracker.id)))
    atk = rewards.player_atk(level, gear["atk"], attrs)
    quests_done = await db.scalar(select(func.count()).where(QuestCompletion.tracker_id == tracker.id)) or 0

    return {
        "today": today.isoformat(),
        "week_key": week,
        "timezone": tracker.timezone,
        "onboarded": tracker.onboarded,
        "character": {
            "name": tracker.character_name,
            "gender": tracker.gender,
            "hair_style": tracker.hair_style,
            "hair_color": tracker.hair_color,
            "skin_tone": tracker.skin_tone,
            "target_job": tracker.target_job,
            "preferred_categories": list(tracker.preferred_categories or []),
        },
        "progress": {
            "level": level,
            "xp": tracker.xp,
            "xp_into_level": into,
            "xp_for_next": need,
            "gold": tracker.gold,
            "career_xp": tracker.career_xp,
            "rank": rewards.rank_of(tracker.career_xp),
            "skill_points": sp["available"],
            "achievements_unlocked": len(unlocked_ach),
            "achievements_total": len(C.ACHIEVEMENTS),
        },
        "streak": {
            "current": s_display,
            "stored": tracker.current_streak,
            "longest": tracker.longest_streak,
            "status": s_status,
            "last_completed_date": tracker.last_completed_date.isoformat() if tracker.last_completed_date else None,
            "shields": tracker.streak_shields,
            "shield_cap": cap,
            "rest_days_used": rest_used,
            "rest_days_allowed": rest_allow,
            "resting_today": today in rest_set,
        },
        "attributes": [
            {"key": c, "value": attrs[c], "cap": C.ATTRIBUTE_CAP, **C.ATTRIBUTE_META[c]} for c in C.CATEGORIES
        ],
        "stats": {
            "atk": atk,
            "guard": gear["guard"],
            "xp_mult": round(effects["xp_mult"], 3),
            "gold_mult": round(effects["gold_mult"], 3),
            "boss_dmg_mult": round(effects["boss_dmg_mult"], 3),
            "crit_chance": round(rewards.crit_chance(attrs, modifier), 3),
        },
        "equipped": gear["equipped"],
        "modifier": {k: modifier[k] for k in ("id", "name", "desc")},
        "career": career.public_summary(career_profile),
        "world": world.build_world(tracker.created_at, utcnow(), quests_done),
    }


# ── Character / onboarding ───────────────────────────────────────────────────
def _validate_appearance(gender: str, hair_style: str, hair_color: str, skin_tone: str) -> None:
    if gender not in C.GENDERS:
        raise HTTPException(422, "Gender tidak valid.")
    if hair_style not in C.HAIR_STYLES[gender]:
        raise HTTPException(422, "Gaya rambut tidak tersedia untuk gender ini.")
    if hair_color not in C.HAIR_COLORS:
        raise HTTPException(422, "Warna rambut tidak valid.")
    if skin_tone not in C.SKIN_TONES:
        raise HTTPException(422, "Warna kulit tidak valid.")


def set_timezone(tracker: HabitTracker, name: str) -> None:
    """Change the player's timezone — rate limited to once per 7 days and
    never allowed to move 'today' backwards past an earlier completion, so the
    daily reset can't be hopped for extra rewards."""
    if name == tracker.timezone:
        return
    try:
        zone = ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, "Zona waktu tidak dikenal.")
    now = utcnow()
    if tracker.tz_changed_at and now - tracker.tz_changed_at < timedelta(days=7):
        raise HTTPException(429, "Zona waktu hanya bisa diubah sekali dalam 7 hari.")
    new_today = now.astimezone(zone).date()
    if tracker.last_completed_date and new_today < tracker.last_completed_date:
        raise HTTPException(409, "Zona waktu baru akan memundurkan hari ini ke sebelum quest terakhirmu.")
    tracker.timezone = name
    tracker.tz_changed_at = now


async def apply_onboarding(db: AsyncSession, tracker: HabitTracker, data) -> None:
    gender = data.gender or tracker.gender
    if gender not in C.GENDERS:
        raise HTTPException(422, "Gender tidak valid.")
    hair_style = data.hair_style or tracker.hair_style
    if hair_style not in C.HAIR_STYLES[gender]:
        hair_style = C.HAIR_STYLES[gender][0]  # gender switch → first valid style
    hair_color = data.hair_color or tracker.hair_color
    skin_tone = data.skin_tone or tracker.skin_tone
    _validate_appearance(gender, hair_style, hair_color, skin_tone)
    tracker.gender, tracker.hair_style, tracker.hair_color, tracker.skin_tone = gender, hair_style, hair_color, skin_tone
    if data.character_name is not None:
        tracker.character_name = data.character_name
    if data.target_job is not None:
        tracker.target_job = data.target_job
    if data.preferred_categories is not None:
        bad = [c for c in data.preferred_categories if c not in C.CATEGORIES]
        if bad:
            raise HTTPException(422, f"Kategori tidak dikenal: {', '.join(bad)}")
        tracker.preferred_categories = list(dict.fromkeys(data.preferred_categories))
    if data.timezone:
        set_timezone(tracker, data.timezone)
    if tracker.character_name and tracker.target_job:
        tracker.onboarded = True


# ── Rest days ────────────────────────────────────────────────────────────────
async def declare_rest_day(db: AsyncSession, tracker: HabitTracker) -> None:
    today = local_today(tracker)
    attrs = await attributes_of(db, tracker.id)
    existing = await rest_days_of(db, tracker.id)
    if today in existing:
        return
    done_today = await db.scalar(
        select(func.count()).where(QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date == today))
    if done_today:
        raise HTTPException(409, "Kamu sudah menyelesaikan quest hari ini — tidak perlu hari istirahat.")
    used = await rest_days_this_week(db, tracker.id, today)
    if used >= rewards.rest_allowance(attrs):
        raise HTTPException(409, "Jatah hari istirahat minggu ini sudah terpakai.")
    db.add(RestDay(tracker_id=tracker.id, day=today))
    await db.flush()


async def cancel_rest_day(db: AsyncSession, tracker: HabitTracker) -> None:
    today = local_today(tracker)
    row = await db.scalar(select(RestDay).where(RestDay.tracker_id == tracker.id, RestDay.day == today))
    if row:
        await db.delete(row)
        await db.flush()
