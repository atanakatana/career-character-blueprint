"""
Persistent models for the gamified habit tracker.

All rows hang off `habit_trackers.id` (one tracker per user), which is how
per-user data isolation is enforced: every query in app/game/* filters on the
caller's tracker id, never on an id supplied by the client alone.

Item, skill, boss, achievement and quest-pool definitions are static content
(app/game/content.py) referenced here by string id — they are not seeded into
the database, so deploys never have to reconcile catalogue rows.
"""
from uuid import uuid4
from datetime import datetime, date, time
from sqlalchemy import (
    String, Text, Integer, SmallInteger, Boolean, Date, Time, TIMESTAMP, ForeignKey,
    UniqueConstraint, Index, func,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID, JSONB
from app.database import Base


def _pk() -> Mapped[UUID]:
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid4)


def _tracker_fk() -> Mapped[UUID]:
    return mapped_column(
        UUID(as_uuid=True), ForeignKey("habit_trackers.id", ondelete="CASCADE"), nullable=False,
    )


class QuestCompletion(Base):
    """Immutable record of a claimed quest, including the written evidence.

    The (tracker_id, quest_key, period_key) unique constraint is the
    database-level guarantee that a reward is issued exactly once per quest
    per period (day for daily quests, ISO week for weekly ones), no matter
    how many times or how concurrently the claim request is repeated.
    Title/category are snapshotted so history survives later edits or
    archiving of the quest definition.
    """
    __tablename__ = "quest_completions"
    __table_args__ = (
        UniqueConstraint("tracker_id", "quest_key", "period_key", name="uq_completion_once_per_period"),
        Index("idx_completions_tracker_date", "tracker_id", "local_date"),
    )

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    quest_key:  Mapped[str]  = mapped_column(String(80), nullable=False)
    period_key: Mapped[str]  = mapped_column(String(16), nullable=False)
    local_date: Mapped[date] = mapped_column(Date, nullable=False)

    title:      Mapped[str]      = mapped_column(String(200), nullable=False)
    category:   Mapped[str]      = mapped_column(String(20), nullable=False)
    source:     Mapped[str]      = mapped_column(String(20), nullable=False)
    difficulty: Mapped[str]      = mapped_column(String(10), nullable=False, default="normal")
    minutes:    Mapped[int|None] = mapped_column(Integer, nullable=True)

    evidence:     Mapped[str] = mapped_column(Text, nullable=False)
    xp_awarded:   Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    gold_awarded: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    career_xp:    Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    boss_damage:  Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    crit:         Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)


class RewardTransaction(Base):
    """Append-only ledger of every XP/gold movement (quests, bosses, shop...).

    Purchase history and the activity timeline are read from here; the
    authoritative balances stay on habit_trackers and are only changed in the
    same transaction that inserts the matching ledger row.
    """
    __tablename__ = "reward_transactions"
    __table_args__ = (Index("idx_reward_tx_tracker_created", "tracker_id", "created_at"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    kind:          Mapped[str]      = mapped_column(String(20), nullable=False)
    # kind values: quest | boss | shop | forge | skill | achievement | job | companion
    currency:      Mapped[str]      = mapped_column(String(10), nullable=False)  # xp | gold | career_xp
    amount:        Mapped[int]      = mapped_column(Integer, nullable=False)
    balance_after: Mapped[int|None] = mapped_column(Integer, nullable=True)
    ref:           Mapped[str|None] = mapped_column(String(120), nullable=True)
    note:          Mapped[str|None] = mapped_column(String(200), nullable=True)

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)


class InventoryItem(Base):
    __tablename__ = "inventory_items"
    __table_args__ = (UniqueConstraint("tracker_id", "item_id", name="uq_inventory_item"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    item_id:     Mapped[str]  = mapped_column(String(40), nullable=False)
    forge_level: Mapped[int]  = mapped_column(Integer, nullable=False, default=0)
    equipped:    Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    acquired_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)


class UserSkill(Base):
    __tablename__ = "user_skills"
    __table_args__ = (UniqueConstraint("tracker_id", "skill_id", name="uq_user_skill"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    skill_id:    Mapped[str] = mapped_column(String(40), nullable=False)
    unlocked_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)


class UserAchievement(Base):
    __tablename__ = "user_achievements"
    __table_args__ = (UniqueConstraint("tracker_id", "achievement_id", name="uq_user_achievement"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    achievement_id: Mapped[str] = mapped_column(String(40), nullable=False)
    unlocked_at:    Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)


class BossBattle(Base):
    """One battle per tracker per ISO week. A finished (defeated) battle is
    kept as boss history; `reward_claimed` makes the defeat reward one-shot."""
    __tablename__ = "boss_battles"
    __table_args__ = (UniqueConstraint("tracker_id", "week_key", name="uq_boss_week"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    week_key:    Mapped[str] = mapped_column(String(10), nullable=False)
    boss_id:     Mapped[str] = mapped_column(String(30), nullable=False)
    modifier_id: Mapped[str] = mapped_column(String(20), nullable=False)

    hp:           Mapped[int] = mapped_column(Integer, nullable=False)
    hp_max:       Mapped[int] = mapped_column(Integer, nullable=False)
    hits:         Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    damage_total: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    defeated:       Mapped[bool]          = mapped_column(Boolean, nullable=False, default=False)
    defeated_at:    Mapped[datetime|None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    reward_claimed: Mapped[bool]          = mapped_column(Boolean, nullable=False, default=False)
    reward_gold:    Mapped[int]           = mapped_column(Integer, nullable=False, default=0)
    reward_career_xp: Mapped[int]         = mapped_column(Integer, nullable=False, default=0)

    last_ultimate_date: Mapped[date|None] = mapped_column(Date, nullable=True)
    log: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)  # last 60 hits

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class RestDay(Base):
    __tablename__ = "rest_days"
    __table_args__ = (UniqueConstraint("tracker_id", "day", name="uq_rest_day"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()
    day:        Mapped[date] = mapped_column(Date, nullable=False)


class JournalEntry(Base):
    __tablename__ = "journal_entries"
    __table_args__ = (UniqueConstraint("tracker_id", "local_date", name="uq_journal_day"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    local_date: Mapped[date]      = mapped_column(Date, nullable=False)
    mood:       Mapped[int|None]  = mapped_column(SmallInteger, nullable=True)  # 1..5
    body:       Mapped[str]       = mapped_column(Text, nullable=False)

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    __table_args__ = (Index("idx_calendar_tracker_date", "tracker_id", "event_date"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    title:      Mapped[str]       = mapped_column(String(150), nullable=False)
    kind:       Mapped[str]       = mapped_column(String(20), nullable=False, default="other")
    event_date: Mapped[date]      = mapped_column(Date, nullable=False)
    start_time: Mapped[time|None] = mapped_column(Time, nullable=True)
    end_time:   Mapped[time|None] = mapped_column(Time, nullable=True)
    notes:      Mapped[str|None]  = mapped_column(Text, nullable=True)
    quest_key:  Mapped[str|None]  = mapped_column(String(80), nullable=True)  # optional link to a quest
    done_at:    Mapped[datetime|None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)


class JobApplication(Base):
    __tablename__ = "job_applications"
    __table_args__ = (Index("idx_jobs_tracker", "tracker_id", "applied_on"),)

    id:         Mapped[UUID] = _pk()
    tracker_id: Mapped[UUID] = _tracker_fk()

    company:    Mapped[str]      = mapped_column(String(120), nullable=False)
    role:       Mapped[str]      = mapped_column(String(150), nullable=False)
    status:     Mapped[str]      = mapped_column(String(20), nullable=False, default="applied")
    applied_on: Mapped[date]     = mapped_column(Date, nullable=False)
    jd_url:     Mapped[str|None] = mapped_column(String(500), nullable=True)
    doc_url:    Mapped[str|None] = mapped_column(String(500), nullable=True)
    notes:      Mapped[str|None] = mapped_column(Text, nullable=True)
    interview_at: Mapped[datetime|None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)

    history:  Mapped[list] = mapped_column(JSONB, nullable=False, default=list)  # [{status, at}]
    rewarded: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)  # stages already paid

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
