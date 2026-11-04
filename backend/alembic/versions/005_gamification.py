"""Gamified habit tracker v2 — economy, character, evidence, bosses, journal...

Extends habit_trackers / habit_quests in place (no existing column is dropped
or retyped, so existing rows survive untouched) and adds the tables behind the
new /api/game system: quest_completions (evidence + exactly-once rewards),
reward_transactions (ledger), inventory_items, user_skills, user_achievements,
boss_battles, rest_days, journal_entries, calendar_events, job_applications.

Data migration: the original tracker used a flat 100 XP/level curve; the new
curve is progressive. To make sure nobody loses a level, existing trackers'
`xp` is raised to at least the new curve's threshold for their stored level.

Revision ID: 005
Revises: 004
Create Date: 2026-11-04
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None


def _pk():
    return sa.Column("id", UUID(as_uuid=True), primary_key=True)


def _tracker_fk():
    return sa.Column("tracker_id", UUID(as_uuid=True), sa.ForeignKey("habit_trackers.id", ondelete="CASCADE"), nullable=False)


def _ts(name="created_at"):
    return sa.Column(name, sa.TIMESTAMP(timezone=True), server_default=sa.text("now()"), nullable=False)


def upgrade() -> None:
    # ── habit_trackers: economy, character, timezone ─────────────────────────
    op.add_column("habit_trackers", sa.Column("gold", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("habit_trackers", sa.Column("career_xp", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("habit_trackers", sa.Column("streak_shields", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("habit_trackers", sa.Column("character_name", sa.String(40), nullable=True))
    op.add_column("habit_trackers", sa.Column("gender", sa.String(10), nullable=False, server_default="male"))
    op.add_column("habit_trackers", sa.Column("hair_style", sa.String(20), nullable=False, server_default="short"))
    op.add_column("habit_trackers", sa.Column("hair_color", sa.String(9), nullable=False, server_default="#3a2a1a"))
    op.add_column("habit_trackers", sa.Column("skin_tone", sa.String(9), nullable=False, server_default="#e0ac69"))
    op.add_column("habit_trackers", sa.Column("preferred_categories", JSONB(), nullable=False, server_default="[]"))
    op.add_column("habit_trackers", sa.Column("onboarded", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("habit_trackers", sa.Column("timezone", sa.String(64), nullable=False, server_default="Asia/Jakarta"))
    op.add_column("habit_trackers", sa.Column("tz_changed_at", sa.TIMESTAMP(timezone=True), nullable=True))
    op.add_column("habit_trackers", sa.Column("last_companion_date", sa.Date(), nullable=True))

    # Existing trackers keep their chosen goal (target_job) and start with
    # onboarded=false, so they pass through the new character-creation step once.

    # Never lose a level when switching from the flat 100 XP/level curve.
    op.execute(
        "UPDATE habit_trackers SET xp = GREATEST(xp, 100*(level-1) + 30*(level-1)*(level-2)) WHERE level > 1"
    )

    # ── habit_quests: habit definition ───────────────────────────────────────
    op.add_column("habit_quests", sa.Column("category", sa.String(20), nullable=False, server_default="productivity"))
    op.add_column("habit_quests", sa.Column("difficulty", sa.String(10), nullable=False, server_default="normal"))
    op.add_column("habit_quests", sa.Column("minutes", sa.Integer(), nullable=True))
    op.add_column("habit_quests", sa.Column("recurrence", sa.String(10), nullable=False, server_default="once"))
    op.add_column("habit_quests", sa.Column("weekdays", sa.String(20), nullable=True))
    op.add_column("habit_quests", sa.Column("archived_at", sa.TIMESTAMP(timezone=True), nullable=True))

    # ── new tables ───────────────────────────────────────────────────────────
    op.create_table(
        "quest_completions", _pk(), _tracker_fk(),
        sa.Column("quest_key", sa.String(80), nullable=False),
        sa.Column("period_key", sa.String(16), nullable=False),
        sa.Column("local_date", sa.Date(), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("category", sa.String(20), nullable=False),
        sa.Column("source", sa.String(20), nullable=False),
        sa.Column("difficulty", sa.String(10), nullable=False, server_default="normal"),
        sa.Column("minutes", sa.Integer(), nullable=True),
        sa.Column("evidence", sa.Text(), nullable=False),
        sa.Column("xp_awarded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("gold_awarded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("career_xp", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("boss_damage", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("crit", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        _ts(),
        sa.UniqueConstraint("tracker_id", "quest_key", "period_key", name="uq_completion_once_per_period"),
    )
    op.create_index("idx_completions_tracker_date", "quest_completions", ["tracker_id", "local_date"])

    op.create_table(
        "reward_transactions", _pk(), _tracker_fk(),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("currency", sa.String(10), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("balance_after", sa.Integer(), nullable=True),
        sa.Column("ref", sa.String(120), nullable=True),
        sa.Column("note", sa.String(200), nullable=True),
        _ts(),
    )
    op.create_index("idx_reward_tx_tracker_created", "reward_transactions", ["tracker_id", "created_at"])

    op.create_table(
        "inventory_items", _pk(), _tracker_fk(),
        sa.Column("item_id", sa.String(40), nullable=False),
        sa.Column("forge_level", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("equipped", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        _ts("acquired_at"),
        sa.UniqueConstraint("tracker_id", "item_id", name="uq_inventory_item"),
    )

    op.create_table(
        "user_skills", _pk(), _tracker_fk(),
        sa.Column("skill_id", sa.String(40), nullable=False),
        _ts("unlocked_at"),
        sa.UniqueConstraint("tracker_id", "skill_id", name="uq_user_skill"),
    )

    op.create_table(
        "user_achievements", _pk(), _tracker_fk(),
        sa.Column("achievement_id", sa.String(40), nullable=False),
        _ts("unlocked_at"),
        sa.UniqueConstraint("tracker_id", "achievement_id", name="uq_user_achievement"),
    )

    op.create_table(
        "boss_battles", _pk(), _tracker_fk(),
        sa.Column("week_key", sa.String(10), nullable=False),
        sa.Column("boss_id", sa.String(30), nullable=False),
        sa.Column("modifier_id", sa.String(20), nullable=False),
        sa.Column("hp", sa.Integer(), nullable=False),
        sa.Column("hp_max", sa.Integer(), nullable=False),
        sa.Column("hits", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("damage_total", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("defeated", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("defeated_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("reward_claimed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("reward_gold", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reward_career_xp", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_ultimate_date", sa.Date(), nullable=True),
        sa.Column("log", JSONB(), nullable=False, server_default="[]"),
        _ts(), _ts("updated_at"),
        sa.UniqueConstraint("tracker_id", "week_key", name="uq_boss_week"),
    )

    op.create_table(
        "rest_days", _pk(), _tracker_fk(),
        sa.Column("day", sa.Date(), nullable=False),
        sa.UniqueConstraint("tracker_id", "day", name="uq_rest_day"),
    )

    op.create_table(
        "journal_entries", _pk(), _tracker_fk(),
        sa.Column("local_date", sa.Date(), nullable=False),
        sa.Column("mood", sa.SmallInteger(), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        _ts(), _ts("updated_at"),
        sa.UniqueConstraint("tracker_id", "local_date", name="uq_journal_day"),
    )

    op.create_table(
        "calendar_events", _pk(), _tracker_fk(),
        sa.Column("title", sa.String(150), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False, server_default="other"),
        sa.Column("event_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=True),
        sa.Column("end_time", sa.Time(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("quest_key", sa.String(80), nullable=True),
        sa.Column("done_at", sa.TIMESTAMP(timezone=True), nullable=True),
        _ts(),
    )
    op.create_index("idx_calendar_tracker_date", "calendar_events", ["tracker_id", "event_date"])

    op.create_table(
        "job_applications", _pk(), _tracker_fk(),
        sa.Column("company", sa.String(120), nullable=False),
        sa.Column("role", sa.String(150), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="applied"),
        sa.Column("applied_on", sa.Date(), nullable=False),
        sa.Column("jd_url", sa.String(500), nullable=True),
        sa.Column("doc_url", sa.String(500), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("interview_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("history", JSONB(), nullable=False, server_default="[]"),
        sa.Column("rewarded", JSONB(), nullable=False, server_default="[]"),
        _ts(), _ts("updated_at"),
    )
    op.create_index("idx_jobs_tracker", "job_applications", ["tracker_id", "applied_on"])


def downgrade() -> None:
    op.drop_index("idx_jobs_tracker", table_name="job_applications")
    op.drop_table("job_applications")
    op.drop_index("idx_calendar_tracker_date", table_name="calendar_events")
    op.drop_table("calendar_events")
    op.drop_table("journal_entries")
    op.drop_table("rest_days")
    op.drop_table("boss_battles")
    op.drop_table("user_achievements")
    op.drop_table("user_skills")
    op.drop_table("inventory_items")
    op.drop_index("idx_reward_tx_tracker_created", table_name="reward_transactions")
    op.drop_table("reward_transactions")
    op.drop_index("idx_completions_tracker_date", table_name="quest_completions")
    op.drop_table("quest_completions")

    for col in ("archived_at", "weekdays", "recurrence", "minutes", "difficulty", "category"):
        op.drop_column("habit_quests", col)
    for col in ("last_companion_date", "tz_changed_at", "timezone", "onboarded", "preferred_categories",
                "skin_tone", "hair_color", "hair_style", "gender", "character_name",
                "streak_shields", "career_xp", "gold"):
        op.drop_column("habit_trackers", col)
    # The xp raise from upgrade() is intentionally NOT reverted: lowering XP
    # could drop a level, and the flat curve is a subset of the new thresholds.
