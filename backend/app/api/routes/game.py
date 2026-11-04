"""
/api/game — the gamified habit tracker (Pro / tier2 only).

Thin HTTP layer: authorisation (`get_pro_user`), request validation, and
transaction boundaries. All rules and maths live in app/game/*. Mutating
endpoints take a row lock on the caller's tracker (`tr.lock_tracker`) and
commit once at the end, so each request is a single atomic unit.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_pro_user
from app.core.entitlements import get_paid_tier
from app.database import get_db
from app.game import (
    ai_quests, analytics, battles, career, character, jobs, journal, quests, rewards, tracker as tr,
)
from app.game import content as C
from app.models.game import UserAchievement
from app.models.user import User
from app.schemas.game import (
    CharacterRequest, CompleteQuestRequest, EventCreate, EventUpdate, GeneratePlanRequest, HabitCreate,
    HabitUpdate, JobCreate, JobUpdate, JournalUpsert,
)

router = APIRouter(prefix="/game", tags=["Game"])


async def _state(db: AsyncSession, tracker, user: User) -> dict:
    profile = await career.load_profile(db, user.email)
    return await tr.build_state(db, tracker, profile)


# ── Access / state ───────────────────────────────────────────────────────────
@router.get("/access", summary="Does this account have Pro (tier2) access? Never 403s.")
async def access(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    tier = await get_paid_tier(db, user.email)
    return {"pro": tier == "tier2", "tier": tier}


@router.get("/state", summary="Full profile: character, progress, streak, attributes, modifiers")
async def get_state(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await _state(db, tracker, user)


@router.get("/content", summary="Static catalogue the UI needs (categories, appearance options)")
async def get_content(user: User = Depends(get_pro_user)) -> dict:
    return {
        "categories": [{"key": c, **C.ATTRIBUTE_META[c]} for c in C.CATEGORIES],
        "difficulties": C.DIFFICULTIES,
        "appearance": {"genders": C.GENDERS, "hair_styles": C.HAIR_STYLES, "hair_colors": C.HAIR_COLORS,
                       "skin_tones": C.SKIN_TONES},
        "jobs": C.DEFAULT_JOBS,
        "event_kinds": C.EVENT_KINDS,
        "job_statuses": C.JOB_STATUSES,
        "limits": {"max_active_habits": C.MAX_ACTIVE_HABITS, "max_rewarded_habits_per_day": C.MAX_REWARDED_HABITS_PER_DAY},
        "ranks": C.RANKS,
        "bosses": [{k: b[k] for k in ("id", "name", "tag", "weak", "sprite", "tint", "color", "desc", "hint")} for b in C.BOSSES],
    }


# ── Character / onboarding ───────────────────────────────────────────────────
@router.put("/character", summary="Onboarding & character edits (partial update)")
async def update_character(data: CharacterRequest, user: User = Depends(get_pro_user),
                           db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await tr.apply_onboarding(db, tracker, data)
    await db.commit()
    return await _state(db, tracker, user)


@router.post("/rest-day", summary="Declare today a rest day (protects the streak)")
async def declare_rest(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await tr.declare_rest_day(db, tracker)
    await db.commit()
    return await _state(db, tracker, user)


@router.delete("/rest-day", summary="Cancel today's rest day")
async def cancel_rest(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await tr.cancel_rest_day(db, tracker)
    await db.commit()
    return await _state(db, tracker, user)


# ── Quests ───────────────────────────────────────────────────────────────────
@router.get("/quests", summary="Today's quest board")
async def get_board(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    profile = await career.load_profile(db, user.email)
    return await quests.build_board(db, tracker, profile)


@router.post("/quests/{quest_key}/complete", summary="Claim a quest with written evidence")
async def complete_quest(quest_key: str, data: CompleteQuestRequest, user: User = Depends(get_pro_user),
                         db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    profile = await career.load_profile(db, user.email)
    result = await quests.complete_quest(db, tracker, profile, quest_key, data.evidence)
    await db.commit()
    result["state"] = await tr.build_state(db, tracker, profile)
    return result


@router.get("/quests/history", summary="Completed-quest history with evidence")
async def quest_history(limit: int = Query(30, ge=1, le=100), offset: int = Query(0, ge=0),
                        user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return {"items": await quests.history(db, tracker, limit, offset)}


@router.get("/habits", summary="Active habits / custom quests with 30-day frequency")
async def list_habits(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return {"habits": await quests.list_habits(db, tracker)}


@router.post("/habits", status_code=201, summary="Create a custom quest or recurring habit")
async def create_habit(data: HabitCreate, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    hq = await quests.create_habit(db, tracker, data)
    await db.commit()
    return {"id": str(hq.id), "key": f"hq:{hq.id}", "habits": await quests.list_habits(db, tracker)}


@router.patch("/habits/{habit_id}", summary="Edit a habit")
async def update_habit(habit_id: UUID, data: HabitUpdate, user: User = Depends(get_pro_user),
                       db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await quests.update_habit(db, tracker, habit_id, data)
    await db.commit()
    return {"habits": await quests.list_habits(db, tracker)}


@router.delete("/habits/{habit_id}", summary="Archive a habit (history is kept)")
async def archive_habit(habit_id: UUID, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await quests.archive_habit(db, tracker, habit_id)
    await db.commit()
    return {"habits": await quests.list_habits(db, tracker)}


@router.post("/quests/generate", summary="Generate a personalised plan (AI with deterministic fallback)")
async def generate_plan(data: GeneratePlanRequest, user: User = Depends(get_pro_user),
                        db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    info = await ai_quests.generate_plan(db, tracker, data.reading, data.goal)
    await db.commit()
    profile = await career.load_profile(db, user.email)
    return {**info, "board": await quests.build_board(db, tracker, profile)}


# ── Boss ─────────────────────────────────────────────────────────────────────
@router.get("/boss", summary="This week's boss battle")
async def get_boss(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    view = await battles.current(db, tracker)
    await db.commit()
    return view


@router.get("/boss/history", summary="Past boss battles")
async def boss_history(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return {"items": await battles.history(db, tracker)}


@router.post("/boss/ultimate", summary="Once-a-day ultimate attack")
async def boss_ultimate(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    result = await battles.ultimate(db, tracker)
    await db.commit()
    result["boss_view"] = await battles.current(db, tracker)
    result["state"] = await _state(db, tracker, user)
    return result


# ── Skills ───────────────────────────────────────────────────────────────────
@router.get("/skills", summary="Skill tree with unlock states and Blueprint-based recommendations")
async def get_skills(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await character.skill_tree(db, tracker, await career.load_profile(db, user.email))


@router.post("/skills/{skill_id}/unlock", summary="Spend skill points on a node")
async def unlock_skill(skill_id: str, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    info = await character.unlock_skill(db, tracker, skill_id)
    await db.commit()
    profile = await career.load_profile(db, user.email)
    return {**info, "tree": await character.skill_tree(db, tracker, profile), "state": await tr.build_state(db, tracker, profile)}


# ── Shop / inventory ─────────────────────────────────────────────────────────
@router.get("/shop", summary="Reward shop catalogue with ownership and affordability")
async def get_shop(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await character.shop(db, tracker)


@router.post("/shop/{item_id}/buy", summary="Buy an item with gold")
async def buy_item(item_id: str, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    info = await character.buy(db, tracker, item_id)
    await db.commit()
    return {**info, "shop": await character.shop(db, tracker), "state": await _state(db, tracker, user)}


@router.get("/inventory", summary="Owned items")
async def get_inventory(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await character.inventory(db, tracker)


@router.post("/inventory/{item_id}/equip", summary="Equip an owned item")
async def equip_item(item_id: str, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await character.equip(db, tracker, item_id)
    await db.commit()
    return {"inventory": await character.inventory(db, tracker), "state": await _state(db, tracker, user)}


@router.post("/inventory/{item_id}/unequip", summary="Unequip an item")
async def unequip_item(item_id: str, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await character.unequip(db, tracker, item_id)
    await db.commit()
    return {"inventory": await character.inventory(db, tracker), "state": await _state(db, tracker, user)}


@router.post("/inventory/{item_id}/forge", summary="Upgrade an owned piece of equipment with gold")
async def forge_item(item_id: str, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    info = await character.forge(db, tracker, item_id)
    await db.commit()
    return {**info, "inventory": await character.inventory(db, tracker), "state": await _state(db, tracker, user)}


@router.get("/purchases", summary="Purchase and forge history")
async def get_purchases(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return {"items": await character.purchases(db, tracker)}


# ── Companion ────────────────────────────────────────────────────────────────
@router.get("/companion", summary="Companion mood and line, derived from real activity")
async def get_companion(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await character.companion(db, tracker)


@router.post("/companion/interact", summary="Greet your companion (small daily gift)")
async def interact_companion(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    result = await character.interact_companion(db, tracker)
    await db.commit()
    return result


# ── Achievements ─────────────────────────────────────────────────────────────
@router.get("/achievements", summary="Achievement list with unlock state")
async def get_achievements(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    unlocked = {a.achievement_id: a.unlocked_at for a in await db.scalars(
        select(UserAchievement).where(UserAchievement.tracker_id == tracker.id))}
    attrs = await tr.attributes_of(db, tracker.id)
    stats = await tr.achievement_stats(db, tracker, attrs, await tr.inventory_of(db, tracker.id))
    return {"items": [{
        **a, "unlocked": a["id"] in unlocked, "unlocked_at": unlocked[a["id"]].isoformat() if a["id"] in unlocked else None,
        "progress": min(stats.get(a["stat"], 0), a["target"]),
    } for a in C.ACHIEVEMENTS]}


# ── Journal / timeline ───────────────────────────────────────────────────────
@router.get("/journal", summary="Journal entries in a date range")
async def list_journal(start: date | None = None, end: date | None = None, user: User = Depends(get_pro_user),
                       db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    today = tr.local_today(tracker)
    end = end or today
    start = start or end - timedelta(days=60)
    if (end - start).days > 400:
        raise HTTPException(422, "Rentang tanggal terlalu panjang.")
    return {"items": await journal.list_entries(db, tracker, start, end)}


@router.get("/journal/{day}", summary="One day's journal entry (or null)")
async def get_journal(day: date, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return {"entry": await journal.get_entry(db, tracker, day)}


@router.put("/journal/{day}", summary="Create or replace a day's journal entry")
async def put_journal(day: date, data: JournalUpsert, user: User = Depends(get_pro_user),
                      db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    entry = await journal.upsert_entry(db, tracker, day, data.body, data.mood)
    await db.commit()
    return {"entry": entry}


@router.delete("/journal/{day}", summary="Delete a journal entry")
async def delete_journal(day: date, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await journal.delete_entry(db, tracker, day)
    await db.commit()
    return {"ok": True}


@router.get("/timeline", summary="Merged activity timeline (quests, journal, bosses, achievements, jobs)")
async def get_timeline(limit: int = Query(30, ge=1, le=100), before: datetime | None = None,
                       user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return {"items": await journal.timeline(db, tracker, limit, before)}


# ── Calendar ─────────────────────────────────────────────────────────────────
@router.get("/calendar", summary="Month grid: events + historical activity indicators")
async def get_calendar(year: int = Query(..., ge=2020, le=2100), month: int = Query(..., ge=1, le=12),
                       user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await journal.month_view(db, tracker, year, month)


@router.get("/calendar/agenda/{day}", summary="A single day's agenda")
async def get_agenda(day: date, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await journal.agenda(db, tracker, day)


@router.post("/calendar/events", status_code=201, summary="Create an event")
async def create_event(data: EventCreate, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    event = await journal.create_event(db, tracker, data)
    await db.commit()
    return {"event": event}


@router.patch("/calendar/events/{event_id}", summary="Edit an event")
async def update_event(event_id: UUID, data: EventUpdate, user: User = Depends(get_pro_user),
                       db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    event = await journal.update_event(db, tracker, event_id, data)
    await db.commit()
    return {"event": event}


@router.post("/calendar/events/{event_id}/toggle", summary="Mark an event done / not done")
async def toggle_event(event_id: UUID, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    event = await journal.toggle_event(db, tracker, event_id)
    await db.commit()
    return {"event": event}


@router.delete("/calendar/events/{event_id}", summary="Delete an event")
async def delete_event(event_id: UUID, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await journal.delete_event(db, tracker, event_id)
    await db.commit()
    return {"ok": True}


# ── Job hunt ─────────────────────────────────────────────────────────────────
@router.get("/jobs", summary="Job applications and pipeline counts")
async def list_jobs(user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await jobs.list_jobs(db, tracker)


@router.post("/jobs", status_code=201, summary="Log a job application")
async def create_job(data: JobCreate, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    job = await jobs.create_job(db, tracker, data)
    await db.commit()
    return {"job": job, **await jobs.list_jobs(db, tracker), "state": await _state(db, tracker, user)}


@router.patch("/jobs/{job_id}", summary="Update an application / advance its status")
async def update_job(job_id: UUID, data: JobUpdate, user: User = Depends(get_pro_user),
                     db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    job = await jobs.update_job(db, tracker, job_id, data)
    await db.commit()
    return {"job": job, **await jobs.list_jobs(db, tracker), "state": await _state(db, tracker, user)}


@router.delete("/jobs/{job_id}", summary="Delete an application record")
async def delete_job(job_id: UUID, user: User = Depends(get_pro_user), db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.lock_tracker(db, user)
    await jobs.delete_job(db, tracker, job_id)
    await db.commit()
    return await jobs.list_jobs(db, tracker)


# ── Analytics ────────────────────────────────────────────────────────────────
@router.get("/analytics", summary="Progress report computed from stored records")
async def get_analytics(range: Literal["week", "month", "quarter"] = "week", user: User = Depends(get_pro_user),
                        db: AsyncSession = Depends(get_db)) -> dict:
    tracker = await tr.read_tracker(db, user)
    return await analytics.report(db, tracker, range)
