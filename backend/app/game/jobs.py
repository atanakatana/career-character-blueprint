"""
Job-hunt pipeline: applications, status history, interview schedule.

The main app has no application tracker of its own, so this is the single
implementation (no duplication). Logging an application counts as a small
real-world action: XP is paid once per application per stage, with one shared
daily cap on job payouts so bulk-logging can't be farmed.
"""
from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import content as C
from app.game import tracker as tr
from app.models.game import JobApplication, RewardTransaction
from app.models.habit_tracker import HabitTracker

STALE_AFTER_DAYS = 7


def _view(j: JobApplication, today) -> dict:
    stale = j.status == "applied" and (today - j.applied_on).days > STALE_AFTER_DAYS
    return {
        "id": str(j.id), "company": j.company, "role": j.role, "status": j.status, "applied_on": j.applied_on.isoformat(),
        "jd_url": j.jd_url, "doc_url": j.doc_url, "notes": j.notes,
        "interview_at": j.interview_at.isoformat() if j.interview_at else None,
        "history": j.history or [], "needs_follow_up": stale,
    }


async def _rewards_paid_today(db: AsyncSession, tracker: HabitTracker) -> int:
    """Job XP payouts (any stage) already made today — one shared daily cap,
    so creating many applications and flipping their status can't be farmed."""
    start = datetime.combine(tr.local_today(tracker), datetime.min.time(), ZoneInfo(tracker.timezone))
    return await db.scalar(select(func.count()).where(
        RewardTransaction.tracker_id == tracker.id, RewardTransaction.kind == "job",
        RewardTransaction.created_at >= start)) or 0


async def list_jobs(db: AsyncSession, tracker: HabitTracker) -> dict:
    today = tr.local_today(tracker)
    rows = list(await db.scalars(select(JobApplication).where(JobApplication.tracker_id == tracker.id)
                                 .order_by(JobApplication.applied_on.desc(), JobApplication.created_at.desc())))
    counts = {s: 0 for s in C.JOB_STATUSES}
    for j in rows:
        counts[j.status] = counts.get(j.status, 0) + 1
    return {"counts": counts, "jobs": [_view(j, today) for j in rows], "rewards": C.JOB_REWARDS}


async def create_job(db: AsyncSession, tracker: HabitTracker, data) -> dict:
    today = tr.local_today(tracker)
    j = JobApplication(
        tracker_id=tracker.id, company=data.company, role=data.role, status="applied",
        applied_on=data.applied_on or today, jd_url=data.jd_url, doc_url=data.doc_url, notes=data.notes,
        history=[{"status": "applied", "at": tr.utcnow().isoformat()}], rewarded=[])
    if await _rewards_paid_today(db, tracker) < C.MAX_JOB_REWARDS_PER_DAY:
        j.rewarded = ["applied"]
        tr.grant_xp(db, tracker, C.JOB_REWARDS["applied"], kind="job", ref="applied")
    db.add(j)
    await db.flush()
    await tr.evaluate_achievements(db, tracker)
    return _view(j, today)


async def update_job(db: AsyncSession, tracker: HabitTracker, job_id, data) -> dict:
    j = await db.scalar(select(JobApplication).where(JobApplication.id == job_id, JobApplication.tracker_id == tracker.id))
    if j is None:
        raise HTTPException(404, "Lamaran tidak ditemukan.")
    fields = data.model_dump(exclude_unset=True)
    for k in ("company", "role", "jd_url", "doc_url", "notes", "applied_on", "interview_at"):
        if k in fields:
            setattr(j, k, fields[k])
    new_status = fields.get("status")
    if new_status and new_status != j.status:
        if new_status not in C.JOB_STATUSES:
            raise HTTPException(422, "Status lamaran tidak valid.")
        j.status = new_status
        j.history = list(j.history or []) + [{"status": new_status, "at": tr.utcnow().isoformat()}]
        if (new_status in C.JOB_REWARDS and new_status not in (j.rewarded or [])
                and await _rewards_paid_today(db, tracker) < C.MAX_JOB_REWARDS_PER_DAY):
            j.rewarded = list(j.rewarded or []) + [new_status]
            tr.grant_xp(db, tracker, C.JOB_REWARDS[new_status], kind="job", ref=new_status)
    await db.flush()
    await tr.evaluate_achievements(db, tracker)
    return _view(j, tr.local_today(tracker))


async def delete_job(db: AsyncSession, tracker: HabitTracker, job_id) -> None:
    j = await db.scalar(select(JobApplication).where(JobApplication.id == job_id, JobApplication.tracker_id == tracker.id))
    if j is None:
        raise HTTPException(404, "Lamaran tidak ditemukan.")
    await db.delete(j)
