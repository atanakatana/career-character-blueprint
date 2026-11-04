"""
Weekly boss battles (service layer).

One BossBattle row per tracker per ISO week, created lazily with an
`INSERT ... ON CONFLICT DO NOTHING` so concurrent first requests converge on
one row. Damage is applied only by quest completion or the once-a-day
ultimate; the defeat reward is gated by `reward_claimed` and paid exactly
once per battle.
"""
from __future__ import annotations

from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import bosses, rewards, tracker as tr
from app.game import content as C
from app.models.game import BossBattle, QuestCompletion
from app.models.habit_tracker import HabitTracker

LOG_CAP = 60


async def ensure_battle(db: AsyncSession, tracker: HabitTracker, day: date) -> BossBattle:
    week = bosses.week_key(day)
    battle = await db.scalar(select(BossBattle).where(BossBattle.tracker_id == tracker.id, BossBattle.week_key == week)
                             .with_for_update())
    if battle is not None:
        return battle
    boss = bosses.boss_for_week(week)
    modifier = rewards.modifier_for_week(week)
    hp = bosses.boss_hp(tracker.level, day, modifier, await _recent_daily_damage(db, tracker, day))
    await db.execute(
        pg_insert(BossBattle).values(
            tracker_id=tracker.id, week_key=week, boss_id=boss["id"], modifier_id=modifier["id"],
            hp=hp, hp_max=hp, log=[])
        .on_conflict_do_nothing(constraint="uq_boss_week"))
    return await db.scalar(select(BossBattle).where(BossBattle.tracker_id == tracker.id, BossBattle.week_key == week)
                           .with_for_update())


async def _recent_daily_damage(db: AsyncSession, tracker: HabitTracker, day: date) -> float | None:
    """Average boss damage per day over the 14 days before `day`; None if the
    player has no completions in that window (newcomers get the default)."""
    total, n = (await db.execute(
        select(func.coalesce(func.sum(QuestCompletion.boss_damage), 0), func.count()).where(
            QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date >= day - timedelta(days=14),
            QuestCompletion.local_date < day))).one()
    return total / 14 if n else None


async def apply_damage(db: AsyncSession, tracker: HabitTracker, battle: BossBattle, dmg: int,
                       source: str, crit: bool, day: date) -> dict:
    """Subtract damage; on the killing blow pay the one-time reward."""
    if battle.hp <= 0:
        # already beaten this week: further quests still count, they just can't re-earn the reward
        return {"hit": False, "hp": 0, "hp_max": battle.hp_max, "defeated": True, "just_defeated": False, "reward": None}
    dealt = min(dmg, battle.hp)
    battle.hp -= dealt
    battle.hits += 1
    battle.damage_total += dealt
    log = list(battle.log or [])
    log.append({"d": dealt, "q": source[:60], "crit": crit, "date": day.isoformat()})
    battle.log = log[-LOG_CAP:]

    reward = None
    just_defeated = False
    if battle.hp <= 0 and not battle.reward_claimed:
        just_defeated = True
        modifier = rewards.modifier_for_week(battle.week_key)
        r = bosses.boss_reward(tracker.level, modifier)
        battle.defeated, battle.defeated_at, battle.reward_claimed = True, tr.utcnow(), True
        battle.reward_gold, battle.reward_career_xp = r["gold"], r["career_xp"]
        tr.grant_gold(db, tracker, r["gold"], kind="boss", ref=battle.boss_id, note=C.BOSS_BY_ID[battle.boss_id]["name"])
        tr.grant_career_xp(db, tracker, r["career_xp"], kind="boss", ref=battle.boss_id)
        reward = r
    return {"hit": True, "damage": dealt, "hp": battle.hp, "hp_max": battle.hp_max, "defeated": battle.hp <= 0,
            "just_defeated": just_defeated, "reward": reward}


def _view(battle: BossBattle) -> dict:
    boss = C.BOSS_BY_ID[battle.boss_id]
    modifier = next(m for m in C.MODIFIERS if m["id"] == battle.modifier_id)
    return {
        "week_key": battle.week_key,
        "boss": {k: boss[k] for k in ("id", "name", "tag", "weak", "sprite", "tint", "color", "desc", "hint")},
        "modifier": {k: modifier[k] for k in ("id", "name", "desc")},
        "hp": battle.hp, "hp_max": battle.hp_max, "hits": battle.hits, "damage_total": battle.damage_total,
        "defeated": battle.defeated, "defeated_at": battle.defeated_at.isoformat() if battle.defeated_at else None,
        "reward": {"gold": battle.reward_gold, "career_xp": battle.reward_career_xp} if battle.reward_claimed else None,
        "log": list(battle.log or [])[-10:][::-1],
    }


async def current(db: AsyncSession, tracker: HabitTracker) -> dict:
    day = tr.local_today(tracker)
    battle = await ensure_battle(db, tracker, day)
    attrs = await tr.attributes_of(db, tracker.id)
    gear = tr.gear_totals(await tr.inventory_of(db, tracker.id))
    atk = rewards.player_atk(tracker.level, gear["atk"], attrs)
    focus = rewards.attribute_effects(attrs)["boss_dmg_mult"]
    view = _view(battle)
    view["player_atk"] = atk
    view["days_left"] = bosses.days_left_in_week(day)
    view["ultimate"] = {
        "damage": bosses.ultimate_damage(atk, focus),
        "available": battle.hp > 0 and battle.last_ultimate_date != day,
    }
    return view


async def history(db: AsyncSession, tracker: HabitTracker, limit: int = 12) -> list[dict]:
    rows = await db.scalars(
        select(BossBattle).where(BossBattle.tracker_id == tracker.id)
        .order_by(BossBattle.week_key.desc()).limit(limit))
    out = []
    for b in rows:
        boss = C.BOSS_BY_ID[b.boss_id]
        out.append({"week_key": b.week_key, "boss_name": boss["name"], "tag": boss["tag"], "defeated": b.defeated,
                    "hp_max": b.hp_max, "hp": b.hp, "hits": b.hits, "damage_total": b.damage_total,
                    "reward": {"gold": b.reward_gold, "career_xp": b.reward_career_xp} if b.reward_claimed else None})
    return out


async def ultimate(db: AsyncSession, tracker: HabitTracker) -> dict:
    """Once per local day: a flat big hit. Awards no XP (so it can't be
    farmed); the boss reward is still one-shot via apply_damage."""
    day = tr.local_today(tracker)
    battle = await ensure_battle(db, tracker, day)
    if battle.hp <= 0:
        raise HTTPException(409, "Boss minggu ini sudah tumbang.")
    if battle.last_ultimate_date == day:
        raise HTTPException(409, "Serangan Pamungkas hari ini sudah terpakai.")
    attrs = await tr.attributes_of(db, tracker.id)
    gear = tr.gear_totals(await tr.inventory_of(db, tracker.id))
    atk = rewards.player_atk(tracker.level, gear["atk"], attrs)
    dmg = bosses.ultimate_damage(atk, rewards.attribute_effects(attrs)["boss_dmg_mult"])
    battle.last_ultimate_date = day
    info = await apply_damage(db, tracker, battle, dmg, "Serangan Pamungkas", False, day)
    await db.flush()
    achievements = await tr.evaluate_achievements(db, tracker)
    return {**info, "achievements": [{"id": a["id"], "name": a["name"], "glyph": a["glyph"]} for a in achievements]}
