"""
Progress analytics — every figure is aggregated from stored records
(quest_completions, journal_entries, the streak columns). Nothing is
estimated, interpolated or invented: days with no records are reported as
zero, and the one *defined* metric ("target adherence") is labelled as such.
"""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import bosses, rewards, tracker as tr
from app.game import content as C
from app.models.game import BossBattle, JournalEntry, QuestCompletion
from app.models.habit_tracker import HabitTracker

DAILY_TARGET = 3  # quests/day that count as a "full" day for target adherence
RANGES = {"week": 7, "month": 30, "quarter": 90}


async def _totals(db: AsyncSession, tracker_id, start: date, end: date) -> dict:
    row = (await db.execute(
        select(func.count(), func.coalesce(func.sum(QuestCompletion.xp_awarded), 0),
               func.coalesce(func.sum(QuestCompletion.gold_awarded), 0),
               func.count(func.distinct(QuestCompletion.local_date)))
        .where(QuestCompletion.tracker_id == tracker_id, QuestCompletion.local_date >= start,
               QuestCompletion.local_date <= end))).one()
    return {"quests": row[0], "xp": int(row[1]), "gold": int(row[2]), "active_days": row[3]}


async def report(db: AsyncSession, tracker: HabitTracker, range_name: str) -> dict:
    days = RANGES[range_name]
    end = tr.local_today(tracker)
    start = end - timedelta(days=days - 1)
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=days - 1)

    per_day = {
        d: (n, int(xp), int(g))
        for d, n, xp, g in (await db.execute(
            select(QuestCompletion.local_date, func.count(), func.sum(QuestCompletion.xp_awarded),
                   func.sum(QuestCompletion.gold_awarded))
            .where(QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date >= start,
                   QuestCompletion.local_date <= end).group_by(QuestCompletion.local_date))).all()
    }
    journal_days = set(await db.scalars(select(JournalEntry.local_date).where(
        JournalEntry.tracker_id == tracker.id, JournalEntry.local_date >= start, JournalEntry.local_date <= end)))

    series, adherence_sum = [], 0.0
    cumulative = 0
    for i in range(days):
        d = start + timedelta(days=i)
        n, xp, gold = per_day.get(d, (0, 0, 0))
        cumulative += xp
        adherence_sum += min(1.0, n / DAILY_TARGET)
        series.append({"date": d.isoformat(), "quests": n, "xp": xp, "gold": gold, "cumulative_xp": cumulative,
                       "journal": d in journal_days})

    cat_rows = (await db.execute(
        select(QuestCompletion.category, func.count()).where(
            QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date >= start,
            QuestCompletion.local_date <= end).group_by(QuestCompletion.category))).all()
    cat_total = sum(n for _, n in cat_rows) or 1
    categories = [{"category": c, "label": C.ATTRIBUTE_META[c]["label"], "count": n, "share": round(n / cat_total, 3)}
                  for c, n in sorted(cat_rows, key=lambda r: -r[1])]

    current = await _totals(db, tracker.id, start, end)
    previous = await _totals(db, tracker.id, prev_start, prev_end)

    weekly = []
    for w in range(max(1, min(12, (days + 6) // 7))):
        ws = end - timedelta(days=7 * (w + 1) - 1)
        we = end - timedelta(days=7 * w)
        t = await _totals(db, tracker.id, ws, we)
        weekly.append({"week_start": ws.isoformat(), **t})
    weekly.reverse()

    bosses_won = await db.scalar(select(func.count()).where(
        BossBattle.tracker_id == tracker.id, BossBattle.defeated.is_(True))) or 0
    bosses_seen = await db.scalar(select(func.count()).where(BossBattle.tracker_id == tracker.id)) or 0
    attrs = await tr.attributes_of(db, tracker.id)
    level, into, need = rewards.level_progress(tracker.xp)

    return {
        "range": range_name, "start": start.isoformat(), "end": end.isoformat(), "days": days,
        "series": series,
        "totals": {**current, "journal_days": len(journal_days),
                   # defined metric: share of the daily target (3 quests) reached, averaged over the window
                   "target_adherence": round(adherence_sum / days, 3), "daily_target": DAILY_TARGET},
        "previous": previous,
        "delta": {k: current[k] - previous[k] for k in ("quests", "xp", "gold", "active_days")},
        "categories": categories,
        "weekly": weekly,
        "streak": {"current": tracker.current_streak, "longest": tracker.longest_streak},
        "attributes": [{"key": c, "label": C.ATTRIBUTE_META[c]["label"], "value": attrs[c]} for c in C.CATEGORIES],
        "bosses": {"defeated": bosses_won, "fought": bosses_seen},
        "level": {"level": max(level, tracker.level), "xp": tracker.xp, "xp_into_level": into, "xp_for_next": need},
        "has_data": current["quests"] > 0 or previous["quests"] > 0,
    }
