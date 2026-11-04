"""
Journal, activity timeline and productivity calendar.

History is append-mostly and independent of the quest definitions: the
timeline is assembled from quest_completions (which snapshot title/category/
evidence), journal entries, boss battles, achievements and job events, so
archiving or editing a habit never rewrites the past.
"""
from __future__ import annotations

import calendar as _cal
from datetime import date, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import content as C
from app.game import tracker as tr
from app.models.game import (
    BossBattle, CalendarEvent, JobApplication, JournalEntry, QuestCompletion, RestDay, UserAchievement,
)
from app.models.habit_tracker import HabitTracker

JOURNAL_MAX_BACKDATE_DAYS = 365


# ── Journal ──────────────────────────────────────────────────────────────────
def _entry_view(e: JournalEntry) -> dict:
    return {"date": e.local_date.isoformat(), "mood": e.mood, "body": e.body,
            "updated_at": e.updated_at.isoformat() if e.updated_at else None}


async def get_entry(db: AsyncSession, tracker: HabitTracker, day: date) -> dict | None:
    e = await db.scalar(select(JournalEntry).where(JournalEntry.tracker_id == tracker.id, JournalEntry.local_date == day))
    return _entry_view(e) if e else None


async def upsert_entry(db: AsyncSession, tracker: HabitTracker, day: date, body: str, mood: int | None) -> dict:
    today = tr.local_today(tracker)
    if day > today:
        raise HTTPException(422, "Tidak bisa menulis jurnal untuk hari yang belum terjadi.")
    if (today - day).days > JOURNAL_MAX_BACKDATE_DAYS:
        raise HTTPException(422, "Tanggal jurnal terlalu lama.")
    e = await db.scalar(select(JournalEntry).where(JournalEntry.tracker_id == tracker.id, JournalEntry.local_date == day))
    if e is None:
        e = JournalEntry(tracker_id=tracker.id, local_date=day, body=body, mood=mood)
        db.add(e)
    else:
        e.body, e.mood = body, mood
    await db.flush()
    await tr.evaluate_achievements(db, tracker)
    await db.refresh(e)
    return _entry_view(e)


async def list_entries(db: AsyncSession, tracker: HabitTracker, start: date, end: date) -> list[dict]:
    rows = await db.scalars(select(JournalEntry).where(
        JournalEntry.tracker_id == tracker.id, JournalEntry.local_date >= start, JournalEntry.local_date <= end)
        .order_by(JournalEntry.local_date.desc()))
    return [_entry_view(e) for e in rows]


async def delete_entry(db: AsyncSession, tracker: HabitTracker, day: date) -> None:
    e = await db.scalar(select(JournalEntry).where(JournalEntry.tracker_id == tracker.id, JournalEntry.local_date == day))
    if e is None:
        raise HTTPException(404, "Catatan tidak ditemukan.")
    await db.delete(e)


# ── Timeline ─────────────────────────────────────────────────────────────────
async def timeline(db: AsyncSession, tracker: HabitTracker, limit: int, before: datetime | None) -> list[dict]:
    """Newest-first merged activity feed. Each source is capped at `limit` and
    merged, so the result is exact for the first `limit` items."""
    items: list[dict] = []

    q = select(QuestCompletion).where(QuestCompletion.tracker_id == tracker.id)
    if before:
        q = q.where(QuestCompletion.created_at < before)
    for c in await db.scalars(q.order_by(QuestCompletion.created_at.desc()).limit(limit)):
        items.append({"type": "quest", "at": c.created_at, "date": c.local_date.isoformat(), "title": c.title,
                      "detail": c.evidence, "category": c.category, "xp": c.xp_awarded, "gold": c.gold_awarded,
                      "crit": c.crit})

    q = select(JournalEntry).where(JournalEntry.tracker_id == tracker.id)
    if before:
        q = q.where(JournalEntry.updated_at < before)
    for e in await db.scalars(q.order_by(JournalEntry.updated_at.desc()).limit(limit)):
        items.append({"type": "journal", "at": e.updated_at, "date": e.local_date.isoformat(),
                      "title": "Catatan jurnal", "detail": e.body[:240], "mood": e.mood})

    q = select(BossBattle).where(BossBattle.tracker_id == tracker.id, BossBattle.defeated.is_(True))
    if before:
        q = q.where(BossBattle.defeated_at < before)
    for b in await db.scalars(q.order_by(BossBattle.defeated_at.desc()).limit(limit)):
        boss = C.BOSS_BY_ID[b.boss_id]
        items.append({"type": "boss", "at": b.defeated_at, "date": b.week_key, "title": f"{boss['name']} tumbang",
                      "detail": f"+{b.reward_gold} gold · +{b.reward_career_xp} career XP · {b.hits} serangan"})

    q = select(UserAchievement).where(UserAchievement.tracker_id == tracker.id)
    if before:
        q = q.where(UserAchievement.unlocked_at < before)
    for a in await db.scalars(q.order_by(UserAchievement.unlocked_at.desc()).limit(limit)):
        meta = C.ACHIEVEMENT_BY_ID.get(a.achievement_id)
        if meta:
            items.append({"type": "achievement", "at": a.unlocked_at, "date": a.unlocked_at.date().isoformat(),
                          "title": f"Pencapaian: {meta['name']}", "detail": meta["desc"]})

    q = select(JobApplication).where(JobApplication.tracker_id == tracker.id)
    if before:
        q = q.where(JobApplication.created_at < before)
    for j in await db.scalars(q.order_by(JobApplication.created_at.desc()).limit(limit)):
        items.append({"type": "job", "at": j.created_at, "date": j.applied_on.isoformat(),
                      "title": f"Lamaran: {j.company}", "detail": f"{j.role} · {j.status}"})

    items.sort(key=lambda i: i["at"], reverse=True)
    items = items[:limit]
    for i in items:
        i["at"] = i["at"].isoformat()
    return items


# ── Calendar ─────────────────────────────────────────────────────────────────
def _event_view(e: CalendarEvent) -> dict:
    return {
        "id": str(e.id), "title": e.title, "kind": e.kind, "date": e.event_date.isoformat(),
        "start_time": e.start_time.strftime("%H:%M") if e.start_time else None,
        "end_time": e.end_time.strftime("%H:%M") if e.end_time else None,
        "notes": e.notes, "quest_key": e.quest_key, "done": e.done_at is not None,
    }


def _check_times(start, end) -> None:
    if start and end and end < start:
        raise HTTPException(422, "Jam selesai harus setelah jam mulai.")


async def month_view(db: AsyncSession, tracker: HabitTracker, year: int, month: int) -> dict:
    first = date(year, month, 1)
    last = date(year, month, _cal.monthrange(year, month)[1])
    events = list(await db.scalars(select(CalendarEvent).where(
        CalendarEvent.tracker_id == tracker.id, CalendarEvent.event_date >= first, CalendarEvent.event_date <= last)
        .order_by(CalendarEvent.event_date, CalendarEvent.start_time)))
    quests = dict((await db.execute(
        select(QuestCompletion.local_date, func.count()).where(
            QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date >= first, QuestCompletion.local_date <= last)
        .group_by(QuestCompletion.local_date))).all())
    journals = set(await db.scalars(select(JournalEntry.local_date).where(
        JournalEntry.tracker_id == tracker.id, JournalEntry.local_date >= first, JournalEntry.local_date <= last)))
    rests = set(await db.scalars(select(RestDay.day).where(
        RestDay.tracker_id == tracker.id, RestDay.day >= first, RestDay.day <= last)))
    days = {}
    for n in range(1, last.day + 1):
        d = date(year, month, n)
        days[d.isoformat()] = {"quests": quests.get(d, 0), "journal": d in journals, "rest": d in rests}
    return {"year": year, "month": month, "today": tr.local_today(tracker).isoformat(),
            "days": days, "events": [_event_view(e) for e in events]}


async def create_event(db: AsyncSession, tracker: HabitTracker, data) -> dict:
    if data.kind not in C.EVENT_KINDS:
        raise HTTPException(422, "Jenis acara tidak dikenal.")
    _check_times(data.start_time, data.end_time)
    count = await db.scalar(select(func.count()).where(CalendarEvent.tracker_id == tracker.id)) or 0
    if count >= 2000:
        raise HTTPException(409, "Terlalu banyak acara tersimpan.")
    e = CalendarEvent(tracker_id=tracker.id, title=data.title, kind=data.kind, event_date=data.date,
                      start_time=data.start_time, end_time=data.end_time, notes=data.notes, quest_key=data.quest_key)
    db.add(e)
    await db.flush()
    return _event_view(e)


async def _owned_event(db: AsyncSession, tracker: HabitTracker, event_id) -> CalendarEvent:
    e = await db.scalar(select(CalendarEvent).where(CalendarEvent.id == event_id, CalendarEvent.tracker_id == tracker.id))
    if e is None:
        raise HTTPException(404, "Acara tidak ditemukan.")
    return e


async def update_event(db: AsyncSession, tracker: HabitTracker, event_id, data) -> dict:
    e = await _owned_event(db, tracker, event_id)
    fields = data.model_dump(exclude_unset=True)
    if "kind" in fields and fields["kind"] not in C.EVENT_KINDS:
        raise HTTPException(422, "Jenis acara tidak dikenal.")
    for src, dst in (("title", "title"), ("kind", "kind"), ("date", "event_date"), ("start_time", "start_time"),
                     ("end_time", "end_time"), ("notes", "notes"), ("quest_key", "quest_key")):
        if src in fields:
            setattr(e, dst, fields[src])
    _check_times(e.start_time, e.end_time)
    await db.flush()
    return _event_view(e)


async def toggle_event(db: AsyncSession, tracker: HabitTracker, event_id) -> dict:
    e = await _owned_event(db, tracker, event_id)
    e.done_at = None if e.done_at else tr.utcnow()
    await db.flush()
    return _event_view(e)


async def delete_event(db: AsyncSession, tracker: HabitTracker, event_id) -> None:
    await db.delete(await _owned_event(db, tracker, event_id))


async def agenda(db: AsyncSession, tracker: HabitTracker, day: date) -> dict:
    """One-day view: the events plus what was achieved that day."""
    events = list(await db.scalars(select(CalendarEvent).where(
        CalendarEvent.tracker_id == tracker.id, CalendarEvent.event_date == day).order_by(CalendarEvent.start_time)))
    done = list(await db.scalars(select(QuestCompletion).where(
        QuestCompletion.tracker_id == tracker.id, QuestCompletion.local_date == day).order_by(QuestCompletion.created_at)))
    return {
        "date": day.isoformat(),
        "events": [_event_view(e) for e in events],
        "quests": [{"title": c.title, "category": c.category, "xp": c.xp_awarded, "evidence": c.evidence} for c in done],
        "journal": await get_entry(db, tracker, day),
    }
