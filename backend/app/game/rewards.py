"""
Centralised reward / progression maths — pure functions, no I/O.

This is the *only* place XP, gold, crit, streak and attribute effects are
computed. The API layer and the frontend never calculate rewards on their
own; the frontend just renders what these functions produced server-side.
"""
from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass
from datetime import date, timedelta

from app.game import content as C


# ── Levels ───────────────────────────────────────────────────────────────────
def xp_for_level(level: int) -> int:
    """XP required to advance from `level` to `level + 1`."""
    return 100 + (max(level, 1) - 1) * 60


def cumulative_xp(level: int) -> int:
    """Total XP at which a character reaches `level` (level 1 = 0 XP)."""
    n = max(level, 1) - 1
    return 100 * n + 30 * n * (n - 1)


def level_from_xp(xp: int) -> int:
    level = 1
    while xp >= cumulative_xp(level + 1):
        level += 1
    return level


def level_progress(xp: int) -> tuple[int, int, int]:
    """(level, xp earned inside this level, xp needed to finish this level)."""
    level = level_from_xp(xp)
    return level, xp - cumulative_xp(level), xp_for_level(level)


def rank_index(career_xp: int) -> int:
    idx = 0
    for i, r in enumerate(C.RANKS):
        if career_xp >= r["min"]:
            idx = i
    return idx


def rank_of(career_xp: int) -> dict:
    """Current rank plus the next one (None at the top)."""
    i = rank_index(career_xp)
    cur = C.RANKS[i]
    nxt = C.RANKS[i + 1] if i + 1 < len(C.RANKS) else None
    return {"rank": cur["rank"], "index": i, "min": cur["min"],
            "next_rank": nxt["rank"] if nxt else None,
            "next_min": nxt["min"] if nxt else None}


# ── Attribute effects ────────────────────────────────────────────────────────
def _a(attrs: dict, key: str) -> int:
    return int(min(C.ATTRIBUTE_CAP, max(0, attrs.get(key, 0))))


def attribute_effects(attrs: dict) -> dict:
    """Every attribute's concrete effect — see ATTRIBUTE_META for the copy."""
    return {
        "xp_mult":        1 + _a(attrs, "knowledge") * 0.004,
        "gold_mult":      1 + _a(attrs, "social") * 0.004,
        "boss_dmg_mult":  1 + _a(attrs, "focus") * 0.004,
        "crit_bonus":     _a(attrs, "creativity") * 0.0015,
        "atk_bonus":      _a(attrs, "productivity") // 8,
        "shield_bonus":   _a(attrs, "discipline") // 40,
        "rest_bonus":     _a(attrs, "wellbeing") // 50,
    }


def shield_cap(attrs: dict, guard: int) -> int:
    """Streak shields a player can hold: base + discipline + armour guard."""
    return C.SHIELD_MAX + attribute_effects(attrs)["shield_bonus"] + max(0, guard) // 6


def rest_allowance(attrs: dict) -> int:
    """Rest days a player may declare per ISO week."""
    return C.WEEKLY_REST_DAYS + attribute_effects(attrs)["rest_bonus"]


def player_atk(level: int, gear_atk: int, attrs: dict) -> int:
    return 8 + 2 * level + max(0, gear_atk) + attribute_effects(attrs)["atk_bonus"]


# ── Quest rewards ────────────────────────────────────────────────────────────
@dataclass(frozen=True)
class QuestSpec:
    key: str
    title: str
    description: str
    category: str
    difficulty: str
    minutes: int | None
    base_xp: int
    base_gold: int
    source: str          # pool | career | custom | plan
    recurrence: str = "daily"  # daily | weekdays | weekly | once

    @property
    def counts_as_custom(self) -> bool:
        """Self-authored or AI-plan quests deal reduced boss damage and are
        capped per day, so quest *creation* can't be farmed."""
        return self.source in ("custom", "plan")


@dataclass(frozen=True)
class QuestReward:
    xp: int
    gold: int
    career_xp: int
    crit: bool


def custom_quest_xp(minutes: int, difficulty: str) -> tuple[int, int]:
    """Base (xp, gold) for a self-created quest.

    Square-root curve: doubling the claimed duration does not double the
    reward, so inflating the estimate is a poor strategy. Hard-capped.
    """
    mult = C.DIFFICULTIES.get(difficulty, C.DIFFICULTIES["normal"])["mult"]
    xp = max(10, min(75, round(6.5 * math.sqrt(max(minutes, 1)) * mult)))
    return xp, round(xp * 0.42)


def crit_chance(attrs: dict, modifier: dict) -> float:
    base = 0.12 + min(0.15, attribute_effects(attrs)["crit_bonus"])
    return min(0.6, base * modifier.get("crit", 1))


def crit_roll(seed: str, chance: float) -> bool:
    """Deterministic crit. Seeded by (tracker, quest, period) so replaying or
    re-submitting a request can never re-roll a better outcome."""
    h = int(hashlib.sha256(seed.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
    return h < chance


def compute_quest_reward(spec: QuestSpec, attrs: dict, modifier: dict, crit: bool) -> QuestReward:
    eff = attribute_effects(attrs)
    xp = spec.base_xp * eff["xp_mult"] * modifier.get("xp", 1) * modifier.get("cat_xp", {}).get(spec.category, 1)
    gold = spec.base_gold * eff["gold_mult"] * modifier.get("gold", 1) * modifier.get("cat_gold", {}).get(spec.category, 1)
    xp, gold = round(xp), round(gold)
    if crit:
        xp, gold = xp * 2, gold * 2
    return QuestReward(xp=xp, gold=gold, career_xp=round(xp * 0.6), crit=crit)


# ── Modifiers ────────────────────────────────────────────────────────────────
def modifier_for_week(week_key: str) -> dict:
    h = int(hashlib.sha256(week_key.encode()).hexdigest()[:8], 16)
    return C.MODIFIERS[h % len(C.MODIFIERS)]


# ── Streaks ──────────────────────────────────────────────────────────────────
@dataclass(frozen=True)
class StreakResult:
    streak: int
    shields: int
    shields_used: int
    softened: bool   # streak broke but a long run kept half its length
    broke: bool


def _uncovered_gap(last: date, today: date, rest_days: set[date]) -> list[date]:
    missing = [last + timedelta(days=i) for i in range(1, (today - last).days)]
    return [d for d in missing if d not in rest_days]


def update_streak(last: date | None, today: date, streak: int, shields: int,
                  rest_days: set[date]) -> StreakResult:
    """Streak after the player completes a quest on `today` for the first time.

    - consecutive day            -> +1
    - gap, every missed day is a declared rest day -> +1 (free)
    - gap, remaining days covered by shields       -> +1, shields spent
    - otherwise the run breaks. Runs of 7+ that missed at most 3 days land
      softly (half the run is kept) instead of dropping to 1 — missing a few
      days should feel recoverable, not catastrophic.
    """
    if last is None or streak <= 0:
        return StreakResult(1, shields, 0, False, False)
    if today <= last:
        return StreakResult(streak, shields, 0, False, False)
    uncovered = _uncovered_gap(last, today, rest_days)
    if len(uncovered) <= shields:
        return StreakResult(streak + 1, shields - len(uncovered), len(uncovered), False, False)
    if streak >= 7 and len(uncovered) <= 3:
        return StreakResult(streak // 2 + 1, shields, 0, True, True)
    return StreakResult(1, shields, 0, False, True)


def streak_status(last: date | None, today: date, streak: int, shields: int,
                  rest_days: set[date]) -> tuple[str, int]:
    """(status, streak to *display*). Pure read-side view; never mutates."""
    if last is None or streak <= 0:
        return "new", 0
    if last >= today:
        return "active", streak
    gap_days = (today - last).days
    if gap_days == 1:
        return "pending", streak
    uncovered = _uncovered_gap(last, today, rest_days)
    if len(uncovered) <= shields:
        return "protected", streak
    return "resting", 0
